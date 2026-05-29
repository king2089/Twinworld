import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '../utils/supabase';
import { agoraService, fetchAgoraToken } from '../services/agoraService';
import { createMuxLiveForStream, completeMuxLive } from '../services/muxLiveService';
import { getMuxHlsUrl } from '../config/muxConfig';
import { hashUserIdToAgoraUid } from '../utils/agoraUid';
import { buildGoLiveChannelName } from '../utils/agoraChannel';
import { useVideoStore } from '../store/useVideoStore';
import { trackLiveEvent, LiveAnalyticsEvents } from '../utils/liveAnalytics';
import { createHostLivePresenceChannel } from './useLivePresence';
import { notifyFollowersHostWentLive } from '../services/liveGoLiveNotifyService';
import { fetchLiveRecapStats, resolveLiveStreamStartIso } from '../utils/liveRecapStats';

async function touchStreamHeartbeat(streamId, userId) {
  const nowIso = new Date().toISOString();
  const { error: hbErr } = await supabase.rpc('touch_live_stream_heartbeat', {
    p_stream_id: streamId,
  });
  if (hbErr) {
    await supabase
      .from('live_streams')
      .update({ host_last_seen_at: nowIso })
      .eq('id', streamId)
      .eq('host_id', userId);
  }
}

/**
 * useGoLive — Neural Live Broadcasting Hook
 */
export function useGoLive({ userId }) {
  const [isPreparing, setIsPreparing] = useState(false);
  const [isLive, setIsLive] = useState(false);
  const [liveStreamId, setLiveStreamId] = useState(null);
  const [channelName, setChannelName] = useState(null);
  const [startedAt, setStartedAt] = useState(null);
  const [liveSeconds, setLiveSeconds] = useState(0);
  const [hostChannel, setHostChannel] = useState(null);
  const [muxIngest, setMuxIngest] = useState(null);
  const [liveMeta, setLiveMeta] = useState({ title: '', category: 'General' });
  const peakViewerCountRef = useRef(0);
  const sessionNewFollowersRef = useRef(0);
  const streamStartedAtRef = useRef(null);

  useEffect(() => {
    let interval = null;
    if (isLive && startedAt) {
      interval = setInterval(() => {
        setLiveSeconds(Math.floor((Date.now() - startedAt) / 1000));
      }, 1000);
    } else {
      setLiveSeconds(0);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isLive, startedAt]);

  useEffect(() => {
    if (!isLive || !liveStreamId) return undefined;
    const poll = setInterval(async () => {
      const { data } = await supabase
        .from('live_streams')
        .select('viewer_count')
        .eq('id', liveStreamId)
        .maybeSingle();
      const n = data?.viewer_count || 0;
      if (n > peakViewerCountRef.current) peakViewerCountRef.current = n;
    }, 12_000);
    return () => clearInterval(poll);
  }, [isLive, liveStreamId]);

  /** Count new followers during this broadcast (viewer follow from Live room / upgrade). */
  useEffect(() => {
    if (!isLive || !userId) return undefined;
    const channel = supabase
      .channel(`live-host-follows-${userId}-${liveStreamId || 'broadcast'}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'follows',
          filter: `following_id=eq.${userId}`,
        },
        () => {
          sessionNewFollowersRef.current += 1;
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [isLive, liveStreamId, userId]);

  const startLive = useCallback(async (meta = {}) => {
    if (isLive || isPreparing || !userId) return null;
    setIsPreparing(true);
    peakViewerCountRef.current = 0;
    sessionNewFollowersRef.current = 0;
    const title = meta.title || liveMeta.title || 'Live on Twin World';
    const category = meta.category || liveMeta.category || 'General';
    setLiveMeta({ title, category });

    try {
      const generatedChannel = buildGoLiveChannelName(userId);
      const uid = hashUserIdToAgoraUid(userId);

      await agoraService.initialize();
      let rtcToken = '';
      try {
        rtcToken = await fetchAgoraToken(generatedChannel, uid, 'publisher');
      } catch (tokenErr) {
        console.warn('[useGoLive] Token fetch failed, trying App-ID-only join:', tokenErr?.message);
      }
      await agoraService.joinBroadcast(generatedChannel, uid, rtcToken);

      const nowIso = new Date().toISOString();
      const baseRow = {
        host_id: userId,
        channel_name: generatedChannel,
        status: 'live',
        host_last_seen_at: nowIso,
        ended_at: null,
      };

      let { data, error } = await supabase
        .from('live_streams')
        .insert({ ...baseRow, feature_config: { title, category } })
        .select('id, channel_name')
        .single();

      if (error && /feature_config|schema cache/i.test(error.message || '')) {
        console.warn('[useGoLive] feature_config missing — insert without metadata');
        ({ data, error } = await supabase
          .from('live_streams')
          .insert(baseRow)
          .select('id, channel_name')
          .single());
      }

      if (error) throw error;

      setLiveStreamId(data.id);
      setChannelName(data.channel_name);
      const startedMs = Date.now();
      streamStartedAtRef.current = startedMs;
      setStartedAt(startedMs);
      setIsLive(true);
      useVideoStore.getState().setHostBroadcastingStreamId(data.id);

      const ch = createHostLivePresenceChannel(data.id, userId);
      setHostChannel(ch);

      await touchStreamHeartbeat(data.id, userId);
      useVideoStore.getState().fetchLiveStreams({ viewerId: userId }).catch(() => {});

      notifyFollowersHostWentLive({
        streamId: data.id,
        hostId: userId,
        channelName: data.channel_name,
        title,
      }).catch((e) => console.warn('[useGoLive] follower notify:', e?.message));

      const heartbeat = setInterval(() => {
        touchStreamHeartbeat(data.id, userId).catch(() => {});
      }, 25_000);
      ch._heartbeatInterval = heartbeat;

      createMuxLiveForStream(data.id)
        .then(async (mux) => {
          if (mux?.stream_key || mux?.rtmp_url) {
            setMuxIngest({
              streamKey: mux.stream_key,
              rtmpUrl: mux.rtmp_url,
              playbackId: mux.mux_playback_id,
              hlsUrl: mux.hls_url,
            });
          }
          if (mux?.mux_playback_id) {
            await touchStreamHeartbeat(data.id, userId);
          }
          useVideoStore.getState().fetchLiveStreams({ viewerId: userId }).catch(() => {});
        })
        .catch((e) => {
          if (e?.code !== 'MUX_NOT_CONFIGURED') {
            console.warn('[useGoLive] Mux live:', e?.message);
          }
        });

      return data.id;
    } catch (err) {
      console.error('[useGoLive] Start Failure:', err.message);
      try {
        await agoraService.leaveChannel();
      } catch (_) {}
      throw err;
    } finally {
      setIsPreparing(false);
    }
  }, [isLive, isPreparing, userId, liveMeta.title, liveMeta.category]);

  const stopLive = useCallback(async (sessionLikes = 0) => {
    if (!isLive && !liveStreamId) return null;

    const streamId = liveStreamId;
    const endedAtMs = Date.now();
    const startMs = streamStartedAtRef.current || startedAt || null;
    const duration =
      liveSeconds ||
      (startMs ? Math.floor((endedAtMs - startMs) / 1000) : 0);
    const peakViewers = peakViewerCountRef.current;
    const liveSessionFollowers = sessionNewFollowersRef.current;

    setIsLive(false);

    try {
      await agoraService.leaveChannel();
    } catch (err) {
      console.warn('[useGoLive] Agora leave error:', err.message);
    }

    let finalViewerCount = peakViewers;
    let vodHlsUrl = null;

    if (streamId) {
      const { data: muxRow } = await supabase
        .from('live_streams')
        .select('mux_live_stream_id, mux_playback_id, viewer_count')
        .eq('id', streamId)
        .maybeSingle();

      finalViewerCount = Math.max(peakViewers, muxRow?.viewer_count || 0);

      if (muxRow?.mux_live_stream_id) {
        try {
          const muxDone = await completeMuxLive(streamId, muxRow.mux_live_stream_id);
          vodHlsUrl =
            muxDone?.hls_url ||
            getMuxHlsUrl(muxDone?.mux_playback_id || muxRow.mux_playback_id);
        } catch (e) {
          console.warn('[useGoLive] Mux complete:', e?.message);
          vodHlsUrl = getMuxHlsUrl(muxRow.mux_playback_id);
        }
      }

      const { error: endErr } = await supabase.rpc('end_live_stream', {
        p_stream_id: streamId,
        p_duration_seconds: duration,
        p_peak_viewers: finalViewerCount,
        p_like_count: sessionLikes,
      });

      if (endErr) {
        await supabase
          .from('live_streams')
          .update({
            status: 'ended',
            ended_at: new Date().toISOString(),
            duration_seconds: duration,
            peak_viewer_count: finalViewerCount,
            viewer_count: 0,
            ...(vodHlsUrl ? { vod_hls_url: vodHlsUrl } : {}),
          })
          .eq('id', streamId);
      } else if (vodHlsUrl) {
        await supabase.from('live_streams').update({ vod_hls_url: vodHlsUrl }).eq('id', streamId);
      }

      trackLiveEvent(LiveAnalyticsEvents.LIVE_END, {
        streamId,
        duration,
        peakViewers: finalViewerCount,
      });

      useVideoStore.getState().removeLiveStream(streamId);
      useVideoStore.getState().setHostBroadcastingStreamId(null);
      useVideoStore.getState().fetchLiveStreams().catch(() => {});
    }

    if (hostChannel) {
      if (hostChannel._heartbeatInterval) {
        clearInterval(hostChannel._heartbeatInterval);
      }
      try {
        await hostChannel.untrack();
      } catch (_) {}
      await supabase.removeChannel(hostChannel);
      setHostChannel(null);
    }

    setLiveStreamId(null);
    setChannelName(null);
    setMuxIngest(null);
    setStartedAt(null);
    streamStartedAtRef.current = null;
    peakViewerCountRef.current = 0;
    sessionNewFollowersRef.current = 0;

    let coinsEarned = 0;
    let newFollowers = liveSessionFollowers;
    if (streamId && userId) {
      const fallbackStartIso = startMs ? new Date(startMs).toISOString() : null;
      const streamStartIso = await resolveLiveStreamStartIso(streamId, fallbackStartIso);
      const recap = await fetchLiveRecapStats({
        streamId,
        hostUserId: userId,
        streamStartIso,
      });
      coinsEarned = recap.coinsEarned;
      newFollowers = Math.max(liveSessionFollowers, recap.newFollowers);
    }

    return {
      streamId,
      duration,
      viewerCount: finalViewerCount,
      coinsEarned,
      newFollowers,
      vodHlsUrl,
      title: liveMeta.title,
    };
  }, [isLive, liveStreamId, liveSeconds, startedAt, hostChannel, liveMeta.title]);

  /** Clear stale "still live" UI if DB has no active row for this host. */
  const reconcileStaleBroadcast = useCallback(async () => {
    if (!userId || isLive) return;
    await supabase.rpc('end_stale_live_streams').catch(() => {});
    const { data } = await supabase
      .from('live_streams')
      .select('id')
      .eq('host_id', userId)
      .eq('status', 'live')
      .is('ended_at', null)
      .maybeSingle();
    if (!data) {
      useVideoStore.getState().setHostBroadcastingStreamId(null);
    }
  }, [userId, isLive]);

  const [networkQuality, setNetworkQuality] = useState(0);

  useEffect(() => {
    const handleNetworkQuality = (txQuality) => {
      setNetworkQuality(txQuality);
    };
    agoraService.addNetworkListener(handleNetworkQuality);
    return () => {
      agoraService.removeNetworkListener(handleNetworkQuality);
    };
  }, []);

  return {
    isPreparing,
    isLive,
    liveStreamId,
    channelName,
    liveSeconds,
    liveMeta,
    muxIngest,
    networkQuality,
    startLive,
    stopLive,
    reconcileStaleBroadcast,
  };
}

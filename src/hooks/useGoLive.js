import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '../utils/supabase';
import { agoraService } from '../services/agoraService';

/**
 * useGoLive — Neural Live Broadcasting Hook
 * 
 * Manages the entire lifecycle of a live stream from the broadcaster's perspective.
 * Handles Agora initialization, channel joining, and Supabase stream registration.
 * 
 * @param {Object} params
 * @param {string} params.userId - The broadcaster's user ID.
 */
export function useGoLive({ userId }) {
  const [isPreparing, setIsPreparing] = useState(false);
  const [isLive, setIsLive] = useState(false);
  const [liveStreamId, setLiveStreamId] = useState(null);
  const [channelName, setChannelName] = useState(null);
  const [startedAt, setStartedAt] = useState(null);
  const [liveSeconds, setLiveSeconds] = useState(0);

  // Real-time pulse for the live timer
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

  const startLive = useCallback(async () => {
    if (isLive || isPreparing || !userId) return null;
    setIsPreparing(true);

    try {
      const generatedChannel = `live_${userId}_${Date.now()}`;
      // Map UUID to uint32 for Agora compatibility
      const uid = parseInt(userId.slice(-6), 16) || Math.floor(Math.random() * 1000000);

      await agoraService.initialize();
      await agoraService.joinBroadcast(generatedChannel, uid);

      const { data, error } = await supabase
        .from('live_streams')
        .insert({
          user_id: userId,
          channel_name: generatedChannel,
          status: 'active',
          started_at: new Date().toISOString(),
        })
        .select('id, channel_name')
        .single();

      if (error) throw error;

      setLiveStreamId(data.id);
      setChannelName(data.channel_name);
      setStartedAt(Date.now());
      setIsLive(true);
      return data.id;
    } catch (err) {
      console.error('[useGoLive] Start Failure:', err.message);
      // Ensure we leave channel if we joined but Supabase failed
      try { await agoraService.leaveChannel(); } catch (_) {}
      throw err;
    } finally {
      setIsPreparing(false);
    }
  }, [isLive, isPreparing, userId]);

  const stopLive = useCallback(async () => {
    if (!isLive) return;

    const streamId = liveStreamId;
    
    // Optimistic UI update
    setIsLive(false);
    setStartedAt(null);

    try {
      await agoraService.leaveChannel();
    } catch (err) {
      console.warn('[useGoLive] Agora leave error:', err.message);
    }

    if (streamId) {
      const { error } = await supabase
        .from('live_streams')
        .update({ status: 'ended', ended_at: new Date().toISOString() })
        .eq('id', streamId);

      if (error) {
        console.warn('[useGoLive] Failed to mark stream ended:', error.message);
      }
    }

    setLiveStreamId(null);
    setChannelName(null);
  }, [isLive, liveStreamId]);

  return {
    isPreparing,
    isLive,
    liveStreamId,
    channelName,
    liveSeconds,
    startLive,
    stopLive,
  };
}

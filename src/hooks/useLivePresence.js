import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../utils/supabase';

/**
 * useLivePresence — Neural Live Presence Hook v3.0
 *
 * Tracks the current user as a viewer on a live stream and exposes
 * the real-time viewer count. Self-healing: presence auto-clears on
 * disconnect/crash within ~30s. No manual increment/decrement RPC needed.
 *
 * Key design decisions:
 * - `mounted` flag prevents stale state updates after cleanup
 * - Channel stored in state so leave() is always reactive via useCallback
 * - Handlers registered BEFORE subscribe() — required by Supabase Realtime
 * - Unique presence key (userId + Date.now() + Math.random()) eliminates
 *   duplicate-topic guards — each mount gets its own channel instance
 *
 * @param {string|null} streamId - The live_streams row ID. Pass null to skip.
 * @param {string|null} userId   - The current user's UUID. Pass null to skip.
 * @returns {{ viewerCount: number, connected: boolean, leave: () => Promise<void> }}
 */
export function useLivePresence(streamId, userId) {
  const [viewerCount, setViewerCount] = useState(0);
  const [connected, setConnected] = useState(false);
  const [channel, setChannel] = useState(null);

  const leave = useCallback(async () => {
    if (!channel) return;
    try {
      await channel.untrack();
    } catch (_) {
      // safe to ignore — channel may already be gone
    }
    await supabase.removeChannel(channel);
    setChannel(null);
    setConnected(false);
    setViewerCount(0);
  }, [channel]);

  useEffect(() => {
    if (!streamId || !userId) return;

    let mounted = true;

    const existing = supabase.getChannels().find(c => c.topic === `realtime:live:${streamId}`);
    if (existing) {
      supabase.removeChannel(existing);
    }

    const ch = supabase.channel(`live:${streamId}`, {
      config: {
        // Unique per mount — eliminates duplicate-channel conflicts on re-render
        presence: { key: `${userId}-${Date.now()}-${Math.random()}` },
      },
    });

    const updateCount = () => {
      const state = ch.presenceState();
      if (mounted) setViewerCount(Object.keys(state).length);
    };

    ch.on('presence', { event: 'sync' }, updateCount)
      .on('presence', { event: 'join' }, updateCount)
      .on('presence', { event: 'leave' }, updateCount)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'live_streams',
        filter: `id=eq.${streamId}`
      }, payload => {
        if (mounted && payload.new) {
          setViewerCount(payload.new.viewer_count || 0);
        }
      })
      .subscribe(async (status) => {
        if (!mounted) return;
        if (status === 'SUBSCRIBED') {
          setConnected(true);
          setChannel(ch);
          await ch.track({
            user_id: userId,
            stream_id: streamId,
            joined_at: new Date().toISOString(),
          });
        } else if (['CHANNEL_ERROR', 'TIMED_OUT', 'CLOSED'].includes(status)) {
          setConnected(false);
        }
      });

    return () => {
      mounted = false;
      // Async cleanup — self-contained IIFE so the return value stays void
      (async () => {
        try {
          await ch.untrack();
        } catch (_) {}
        await supabase.removeChannel(ch);
      })();
      setChannel(null);
      setConnected(false);
      setViewerCount(0);
    };
  }, [streamId, userId]);

  return { viewerCount, connected, leave };
}

/**
 * useObserveLiveViewers — Host-side & feed-card observer hook.
 *
 * Joins the same `live:{streamId}` topic as participants so that
 * presenceState() reflects the real viewer pool. Does not call track()
 * so the host/feed card is not counted as a viewer.
 *
 * @param {string|null|undefined} streamId
 * @returns {{ viewerCount: number, connected: boolean }}
 */
export function useObserveLiveViewers(streamId) {
  const [viewerCount, setViewerCount] = useState(0);
  const [connected, setConnected] = useState(false);
  const [hostOnline, setHostOnline] = useState(true); // Default true to prevent flicker on load

  useEffect(() => {
    if (!streamId) {
      setViewerCount(0);
      setConnected(false);
      setHostOnline(false);
      return;
    }

    let active = true;

    const existing = supabase.getChannels().find(c => c.topic === `realtime:live:${streamId}`);
    if (existing) {
      supabase.removeChannel(existing);
    }

    const channel = supabase.channel(`live:${streamId}`);

    const recalc = () => {
      if (!active) return;
      const state = channel.presenceState();
      
      let vCount = 0;
      let hOnline = false;
      
      for (const key in state) {
        const presences = state[key];
        for (const p of presences) {
          if (p.isHost) hOnline = true;
          else vCount++;
        }
      }
      
      setViewerCount(vCount);
      setHostOnline(hOnline);
    };

    channel
      .on('presence', { event: 'sync' }, recalc)
      .on('presence', { event: 'join' }, recalc)
      .on('presence', { event: 'leave' }, recalc)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'live_streams',
        filter: `id=eq.${streamId}`
      }, payload => {
        if (active && payload.new) {
          setViewerCount(payload.new.viewer_count || 0);
        }
      })
      .subscribe((status) => {
        if (!active) return;
        if (status === 'SUBSCRIBED') setConnected(true);
        if (['CHANNEL_ERROR', 'TIMED_OUT', 'CLOSED'].includes(status)) {
          setConnected(false);
        }
      });

    return () => {
      active = false;
      supabase.removeChannel(channel);
      setConnected(false);
      setViewerCount(0);
      setHostOnline(false);
    };
  }, [streamId]);

  return { viewerCount, connected, hostOnline };
}

/**
 * createHostLivePresenceChannel — Host-side standalone channel function.
 * Called outside of React hooks to bind to Agora events or state handlers.
 */
/**
 * useHostLiveDashboard — Host HUD metrics while broadcasting.
 * Viewer count from presence/DB; new followers from realtime follows inserts.
 */
export function useHostLiveDashboard(streamId, hostUserId) {
  const { viewerCount, connected, hostOnline } = useObserveLiveViewers(streamId);
  const [sessionNewFollowers, setSessionNewFollowers] = useState(0);

  useEffect(() => {
    setSessionNewFollowers(0);
    if (!streamId || !hostUserId) return undefined;

    const channel = supabase
      .channel(`host-dashboard-follows-${streamId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'follows',
          filter: `following_id=eq.${hostUserId}`,
        },
        () => {
          setSessionNewFollowers((n) => n + 1);
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [streamId, hostUserId]);

  return { viewerCount, connected, hostOnline, sessionNewFollowers };
}

export function createHostLivePresenceChannel(streamId, userId) {
  const existing = supabase.getChannels().find(c => c.topic === `realtime:live:${streamId}`);
  if (existing) {
    supabase.removeChannel(existing);
  }

  const channel = supabase.channel(`live:${streamId}`, {
    config: {
      presence: { key: `${userId}-host-${Date.now()}` },
    },
  });

  return channel;
}

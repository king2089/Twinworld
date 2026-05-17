import { supabase } from '../utils/supabase';

/**
 * Neural Live Presence Service — v1.0.0
 *
 * Uses Supabase Presence (WebSocket) for viewer tracking.
 * Self-healing: disconnected viewers are auto-removed within ~30s.
 * No manual increment/decrement RPCs needed on the viewer side.
 *
 * @param {string} streamId  - The live_streams row ID
 * @param {string} userId    - The current user's UUID
 * @param {function} onViewerCount - Callback: (count: number, state: object) => void
 * @returns {{ channel, leave: () => Promise<void> }}
 */
export function joinLiveStream({ streamId, userId, onViewerCount }) {
  // Unique presence key per tab/session — prevents duplicate tracking
  // on re-renders while still counting distinct connections
  const presenceKey = `${userId}-${Math.random().toString(36).slice(2)}`;
  const topic = `live:${streamId}`;

  const channel = supabase.channel(topic, {
    config: {
      presence: { key: presenceKey },
    },
  });

  const emitCount = () => {
    const state = channel.presenceState();
    // state shape: { presenceKey: [{ user_id, stream_id, joined_at }], ... }
    const count = Object.keys(state).length;
    onViewerCount?.(count, state);
  };

  channel
    .on('presence', { event: 'sync' }, emitCount)
    .on('presence', { event: 'join' }, emitCount)
    .on('presence', { event: 'leave' }, emitCount)
    .subscribe(async (status) => {
      if (status !== 'SUBSCRIBED') return;

      await channel.track({
        user_id: userId,
        stream_id: streamId,
        joined_at: new Date().toISOString(),
      });
    });

  /**
   * Call this on unmount, back navigation, or app background.
   * Presence auto-cleans on disconnect too, so this is belt-and-suspenders.
   */
  const leave = async () => {
    try {
      await channel.untrack();
      await supabase.removeChannel(channel);
    } catch (e) {
      console.warn('[LivePresence] Leave error (safe to ignore):', e?.message);
    }
  };

  return { channel, leave };
}

/**
 * Subscribe to a live stream's presence as a HOST (observer only).
 * The host does NOT track themselves as a viewer — they just observe the count.
 *
 * @param {string} streamId
 * @param {function} onViewerCount - (count: number) => void
 * @returns {{ leave: () => Promise<void> }}
 */
export function observeLiveViewers({ streamId, onViewerCount }) {
  const topic = `live:${streamId}`;

  const channel = supabase.channel(topic, {
    config: {
      // No presence key — host is observer only
    },
  });

  const emitCount = () => {
    const state = channel.presenceState();
    const count = Object.keys(state).length;
    onViewerCount?.(count);
  };

  channel
    .on('presence', { event: 'sync' }, emitCount)
    .on('presence', { event: 'join' }, emitCount)
    .on('presence', { event: 'leave' }, emitCount)
    .subscribe();

  const leave = async () => {
    try {
      await supabase.removeChannel(channel);
    } catch (e) {
      console.warn('[LivePresence] Observer leave error:', e?.message);
    }
  };

  return { channel, leave };
}

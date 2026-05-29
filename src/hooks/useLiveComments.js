import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '../utils/supabase';
import { isHeartReaction } from '../components/liveRoom/liveLikeUtils';

const REACTION_TTL_MS = 3200;

/**
 * useLiveComments — Real-Time Interaction Hook
 *
 * Supabase Broadcast for chat + reactions; tracks session like count for live UI.
 */
export function useLiveComments(streamId, me, hostUserId) {
  const [comments, setComments] = useState([]);
  const [reactions, setReactions] = useState([]);
  const [connected, setConnected] = useState(false);
  const [sessionLikes, setSessionLikes] = useState(0);
  const channelRef = useRef(null);

  useEffect(() => {
    if (!streamId) {
      setComments([]);
      setReactions([]);
      setConnected(false);
      setSessionLikes(0);
      channelRef.current = null;
      return undefined;
    }

    let active = true;
    const channel = supabase.channel(`live-chat:${streamId}`, {
      config: { broadcast: { self: true } },
    });
    channelRef.current = channel;

    channel
      .on('broadcast', { event: 'comment' }, ({ payload }) => {
        if (!active) return;
        setComments((prev) => [payload, ...prev].slice(0, 80));
      })
      .on('broadcast', { event: 'reaction' }, ({ payload }) => {
        if (!active) return;
        const item = payload;
        if (isHeartReaction(item.emoji)) {
          // Avoid double-counting our own likes (we increment locally on sendReaction)
          if (!me?.id || String(item.user_id) !== String(me.id)) {
            setSessionLikes((n) => n + 1);
          }
        }
        setReactions((prev) => [item, ...prev].slice(0, 40));
        setTimeout(() => {
          if (active) {
            setReactions((prev) => prev.filter((r) => r.id !== item.id));
          }
        }, REACTION_TTL_MS);
      })
      .subscribe((status) => {
        if (!active) return;
        setConnected(status === 'SUBSCRIBED');
      });

    return () => {
      active = false;
      channelRef.current = null;
      supabase.removeChannel(channel);
      setConnected(false);
    };
  }, [streamId]);

  const sendComment = useCallback(
    async (text, isSystem = false) => {
      if (!streamId || !me?.id) return;
      const body = typeof text === 'string' ? text.trim() : '';
      if (!body && !isSystem) return;

      const payload = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        user_id: me.id,
        username: me.username || 'viewer',
        text: body,
        created_at: new Date().toISOString(),
        is_system: isSystem,
        is_host: hostUserId && String(me.id) === String(hostUserId),
      };

      const ch = channelRef.current || supabase.channel(`live-chat:${streamId}`);
      await ch.send({ type: 'broadcast', event: 'comment', payload });
    },
    [streamId, me, hostUserId],
  );

  const sendReaction = useCallback(
    async (emoji) => {
      if (!streamId || !me?.id) return;

      const payload = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        emoji,
        user_id: me.id,
        created_at: new Date().toISOString(),
      };

      if (isHeartReaction(emoji)) {
        setSessionLikes((n) => n + 1);
      }

      const ch = channelRef.current || supabase.channel(`live-chat:${streamId}`);
      await ch.send({ type: 'broadcast', event: 'reaction', payload });
    },
    [streamId, me],
  );

  const moderateComment = useCallback((action, commentId) => {
    if (action === 'delete' && commentId) {
      setComments((prev) => prev.filter((c) => c.id !== commentId));
    }
  }, []);

  return {
    comments,
    reactions,
    sessionLikes,
    connected,
    sendComment,
    sendReaction,
    moderateComment,
  };
}

import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../utils/supabase';

/**
 * useLiveComments — Real-Time Interaction Hook
 * 
 * Leverages Supabase Broadcast for sub-second, ephemeral chat and reactions.
 * Comments are capped at 80 for performance, and reactions have a 2.2s TTL.
 * 
 * @param {string|null} streamId - The live_streams row ID.
 * @param {Object} me            - Current user object { id, username }.
 */
export function useLiveComments(streamId, me) {
  const [comments, setComments] = useState([]);
  const [reactions, setReactions] = useState([]);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    if (!streamId) {
      setComments([]);
      setReactions([]);
      setConnected(false);
      return;
    }

    let active = true;
    const channel = supabase.channel(`live-chat:${streamId}`);

    channel
      .on('broadcast', { event: 'comment' }, ({ payload }) => {
        if (!active) return;
        setComments((prev) => [payload, ...prev].slice(0, 80));
      })
      .on('broadcast', { event: 'reaction' }, ({ payload }) => {
        if (!active) return;
        const item = payload;
        setReactions((prev) => [item, ...prev].slice(0, 40));
        
        // Auto-cleanup reactions after 2.2s for ephemeral burst effects
        setTimeout(() => {
          if (active) {
            setReactions((prev) => prev.filter((r) => r.id !== item.id));
          }
        }, 2200);
      })
      .subscribe((status) => {
        if (!active) return;
        setConnected(status === 'SUBSCRIBED');
      });

    return () => {
      active = false;
      supabase.removeChannel(channel);
      setConnected(false);
    };
  }, [streamId]);

  const sendComment = useCallback(
    async (text) => {
      if (!streamId || !me?.id || !me?.username || !text.trim()) return;
      
      const payload = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        user_id: me.id,
        username: me.username,
        text: text.trim(),
        created_at: new Date().toISOString(),
      };

      await supabase.channel(`live-chat:${streamId}`).send({
        type: 'broadcast',
        event: 'comment',
        payload,
      });
    },
    [streamId, me]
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

      await supabase.channel(`live-chat:${streamId}`).send({
        type: 'broadcast',
        event: 'reaction',
        payload,
      });
    },
    [streamId, me]
  );

  return { comments, reactions, connected, sendComment, sendReaction };
}

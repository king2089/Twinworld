import { create } from 'zustand';
import { supabase } from '../utils/supabase';
import { notificationService } from '../services/notificationService';
import {
  buildPeerCallChannelName,
  buildCallSignal,
  normalizeAgoraChannelName,
  parseCallSignal,
} from '../utils/callChannel';

async function isBlockedPair(userA, userB) {
  const [ab, ba] = await Promise.all([
    supabase
      .from('blocks')
      .select('id')
      .eq('blocker_id', userA)
      .eq('blocked_id', userB)
      .limit(1),
    supabase
      .from('blocks')
      .select('id')
      .eq('blocker_id', userB)
      .eq('blocked_id', userA)
      .limit(1),
  ]);
  if (ab.error || ba.error) {
    console.warn('[CallStore] block check:', ab.error?.message || ba.error?.message);
    return false;
  }
  return (ab.data?.length ?? 0) > 0 || (ba.data?.length ?? 0) > 0;
}

export const useCallStore = create((set, get) => ({
  incomingCall: null,
  activeCall: null,
  peerCallActive: false,

  setPeerCallActive: (active) => set({ peerCallActive: !!active }),

  lastCallError: null,

  initiateCall: async (sender, receiverId, callType = 'video') => {
    set({ lastCallError: null });
    if (!sender?.id || !receiverId) {
      set({ lastCallError: 'missing_peer' });
      return null;
    }

    if (await isBlockedPair(sender.id, receiverId)) {
      console.warn('[CallStore] initiateCall blocked pair');
      set({ lastCallError: 'blocked' });
      return null;
    }

    const channelName = buildPeerCallChannelName(sender.id, receiverId);
    const callerName =
      sender.username || sender.user || sender.displayName || 'Twin Node';
    const callerAvatar = sender.avatar_url || sender.avatar || null;

    console.log('[CallStore] Initiating call', { channelName, callType, receiverId });

    try {
      const { error } = await supabase.from('messages').insert({
        sender_id: sender.id,
        receiver_id: receiverId,
        content: buildCallSignal(callType, 'INIT'),
        metadata: {
          type: 'call_init',
          call_type: callType,
          caller_name: callerName,
          caller_avatar: callerAvatar,
          channel_name: channelName,
        },
      });

      if (error) {
        console.error('[CallStore] Signaling error:', error);
        const msg = String(error.message || '');
        if (msg.includes('blocked') || error.hint?.includes('blocked')) {
          set({ lastCallError: 'blocked' });
        } else if (error.code === '42501' || msg.toLowerCase().includes('policy')) {
          set({ lastCallError: 'rls' });
        } else {
          set({ lastCallError: msg || 'signaling_failed' });
        }
        return null;
      }

      if (notificationService?.sendPushNotification) {
        await notificationService.sendPushNotification(
          receiverId,
          callType === 'audio'
            ? `Voice call from ${callerName}`
            : `Video call from ${callerName}`,
          'Tap to answer',
          {
            type: 'video_call',
            callType,
            channelName,
            caller: {
              id: sender.id,
              username: callerName,
              avatar: callerAvatar,
            },
          },
          sender.id
        );
      }

      return channelName;
    } catch (err) {
      console.error('[CallStore] initiateCall exception:', err);
      return null;
    }
  },

  acceptCall: async (receiver, callerId, callType = 'video') => {
    if (!receiver?.id || !callerId) return;
    const type = callType === 'audio' ? 'audio' : 'video';
    await supabase.from('messages').insert({
      sender_id: receiver.id,
      receiver_id: callerId,
      content: buildCallSignal(type, 'ACCEPTED'),
      metadata: { type: 'call_accept', call_type: type },
    });
  },

  declineCall: async (receiver, callerId, callType = 'video') => {
    if (!receiver?.id || !callerId) return;
    const type = callType === 'audio' ? 'audio' : 'video';
    await supabase.from('messages').insert({
      sender_id: receiver.id,
      receiver_id: callerId,
      content: buildCallSignal(type, 'DECLINED'),
      metadata: { type: 'call_decline', call_type: type },
    });
  },

  /** Either party hung up (ringing or in-call). */
  endCall: async (user, otherUserId, callType = 'video') => {
    if (!user?.id || !otherUserId) return;
    const type = callType === 'audio' ? 'audio' : 'video';
    try {
      await supabase.from('messages').insert({
        sender_id: user.id,
        receiver_id: otherUserId,
        content: buildCallSignal(type, 'ENDED'),
        metadata: { type: 'call_end', call_type: type },
      });
    } catch (err) {
      console.warn('[CallStore] endCall:', err?.message);
    }
  },

  setIncomingCall: (callData) => set({ incomingCall: callData }),

  clearCall: () => set({ incomingCall: null, activeCall: null }),

  subscribeToCalls: (userId) => {
    const handleCallMessage = (payload, perspective) => {
      const { content, id, sender_id, receiver_id, metadata } = payload.new;
      const signal = parseCallSignal(content);
      if (!signal) return;

      if (signal.action === 'INIT' && perspective === 'incoming') {
        if (get().peerCallActive) return;
        set({
          incomingCall: {
            id,
            sender_id,
            call_type: signal.callType,
            caller_name: metadata?.caller_name,
            caller_avatar: metadata?.caller_avatar,
            channel_name:
              normalizeAgoraChannelName(metadata?.channel_name) ||
              buildPeerCallChannelName(sender_id, userId),
          },
        });
        return;
      }

      const fromPeer =
        perspective === 'incoming'
          ? sender_id
          : receiver_id;

      if (signal.action === 'DECLINED') {
        set({
          incomingCall: null,
          activeCall: { status: 'declined', call_type: signal.callType, peer_id: fromPeer },
        });
      } else if (signal.action === 'ENDED') {
        set({
          incomingCall: null,
          activeCall: { status: 'ended', call_type: signal.callType, peer_id: fromPeer },
        });
      } else if (signal.action === 'ACCEPTED') {
        set({
          incomingCall: null,
          activeCall: { status: 'accepted', call_type: signal.callType, peer_id: fromPeer },
        });
      }
    };

    return supabase
      .channel(`calls_${userId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `receiver_id=eq.${userId}`,
        },
        (payload) => handleCallMessage(payload, 'incoming')
      )
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `sender_id=eq.${userId}`,
        },
        (payload) => {
          const signal = parseCallSignal(payload.new?.content);
          if (
            signal?.action === 'ACCEPTED' ||
            signal?.action === 'DECLINED' ||
            signal?.action === 'ENDED'
          ) {
            handleCallMessage(payload, 'outgoing');
          }
        }
      )
      .subscribe((status, err) => {
        if (__DEV__) {
          console.log(`[CallStore] calls realtime: ${status}`, err?.message || '');
        }
      });
  },

  /** Callee: surface ringing UI from any realtime path (messages or calls channel). */
  ringFromCallSignalMessage: (userId, msg) => {
    if (!userId || !msg || msg.receiver_id !== userId) return;
    const signal = parseCallSignal(msg.content);
    if (signal?.action !== 'INIT') return;
    if (get().peerCallActive || get().incomingCall) return;

    set({
      incomingCall: {
        id: msg.id,
        sender_id: msg.sender_id,
        call_type: signal.callType,
        caller_name: msg.metadata?.caller_name,
        caller_avatar: msg.metadata?.caller_avatar,
        channel_name:
          normalizeAgoraChannelName(msg.metadata?.channel_name) ||
          buildPeerCallChannelName(msg.sender_id, userId),
      },
    });
  },
}));

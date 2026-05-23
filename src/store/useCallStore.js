import { create } from 'zustand';
import { supabase } from '../utils/supabase';
import { notificationService } from '../services/notificationService';
import {
  buildPeerCallChannelName,
  buildCallSignal,
  parseCallSignal,
} from '../utils/callChannel';

export const useCallStore = create((set, get) => ({
  incomingCall: null,
  activeCall: null,

  initiateCall: async (sender, receiverId, callType = 'video') => {
    if (!sender?.id || !receiverId) return null;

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

  setIncomingCall: (callData) => set({ incomingCall: callData }),

  clearCall: () => set({ incomingCall: null, activeCall: null }),

  subscribeToCalls: (userId) => {
    const handleCallMessage = (payload, perspective) => {
      const { content, id, sender_id, receiver_id, metadata } = payload.new;
      const signal = parseCallSignal(content);
      if (!signal) return;

      if (signal.action === 'INIT' && perspective === 'incoming') {
        set({
          incomingCall: {
            id,
            sender_id,
            call_type: signal.callType,
            caller_name: metadata?.caller_name,
            caller_avatar: metadata?.caller_avatar,
            channel_name:
              metadata?.channel_name ||
              buildPeerCallChannelName(sender_id, userId),
          },
        });
        return;
      }

      if (signal.action === 'DECLINED') {
        set({ incomingCall: null, activeCall: { status: 'declined', call_type: signal.callType } });
      } else if (signal.action === 'ACCEPTED') {
        set({ incomingCall: null, activeCall: { status: 'accepted', call_type: signal.callType } });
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
          if (signal?.action === 'ACCEPTED' || signal?.action === 'DECLINED') {
            handleCallMessage(payload, 'outgoing');
          }
        }
      )
      .subscribe();
  },
}));

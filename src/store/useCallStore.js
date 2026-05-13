import { create } from 'zustand';
import { supabase } from '../utils/supabase';
import { notificationService } from '../services/notificationService';

export const useCallStore = create((set, get) => ({
  incomingCall: null,
  activeCall: null,

  // Send a signal to "ring" the other user
  initiateCall: async (sender, receiverId, callType = 'video') => {
    console.log('--- Initiating Neural Signal ---');
    try {
      const channelName = `call_${sender.id}_${Date.now()}`;
      
      console.log('--- Debug: Sending Supabase Signal ---');
      const { error } = await supabase
        .from('messages')
        .insert({
          sender_id: sender.id,
          receiver_id: receiverId,
          content: `CALL_SIGNAL:${callType}:INIT`,
          metadata: {
            type: 'call_init',
            caller_name: sender.username || sender.user,
            caller_avatar: sender.avatar,
            channel_name: channelName
          }
        });
      
      if (error) {
        console.error('Signaling Error:', error);
        return;
      }

      console.log('--- Debug: Triggering Push Notification ---');
      if (notificationService && notificationService.sendPushNotification) {
        await notificationService.sendPushNotification(
          receiverId,
          `Vibe Call from ${sender.username || 'Twin Node'}`,
          "Dimensional handshake requested...",
          { type: 'video_call', channelName, caller: sender }
        );
      }
    } catch (err) {
      console.error('--- initiateCall Exception ---', err);
    }
  },

  // Feature 2: Accept/Decline Handshake
  acceptCall: async (receiver, callerId) => {
    await supabase.from('messages').insert({
      sender_id: receiver.id,
      receiver_id: callerId,
      content: 'CALL_SIGNAL:ACCEPTED',
      metadata: { type: 'call_accept' }
    });
  },

  declineCall: async (receiver, callerId) => {
    await supabase.from('messages').insert({
      sender_id: receiver.id,
      receiver_id: callerId,
      content: 'CALL_SIGNAL:DECLINED',
      metadata: { type: 'call_decline' }
    });
  },

  setIncomingCall: (callData) => set({ incomingCall: callData }),

  clearCall: () => set({ incomingCall: null, activeCall: null }),

  subscribeToCalls: (userId) => {
    return supabase
      .channel(`calls_${userId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `receiver_id=eq.${userId}`
        },
        (payload) => {
          const { content, id, sender_id, metadata } = payload.new;
          
          if (content === 'CALL_SIGNAL:video:INIT') {
            set({ incomingCall: { id, sender_id, ...metadata } });
          } else if (content === 'CALL_SIGNAL:DECLINED') {
            set({ activeCall: { status: 'declined' } });
            // Screen will handle navigation back
          } else if (content === 'CALL_SIGNAL:ACCEPTED') {
            set({ activeCall: { status: 'accepted' } });
          }
        }
      )
      .subscribe();
  }
}));

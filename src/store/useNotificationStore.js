import { create } from 'zustand';
import { supabase } from '../utils/supabase';

export const useNotificationStore = create((set, get) => ({
  notifications: [],
  unreadCount: 0,
  loading: false,
  error: null,
  subscription: null,

  fetchNotifications: async (userId) => {
    if (!userId) return;
    set({ loading: true, error: null });

    try {
      const { data, error } = await supabase
        .from('notifications')
        .select(`
          *,
          actor:actor_id (
            username,
            avatar_url,
            full_name
          ),
          video:video_id (
            thumbnail_url,
            video_url
          )
        `)
        .eq('user_id', userId)
        .order('created_at', { ascending: false });

      if (error) throw error;

      const unreadCount = data.filter(n => !n.is_read).length;
      set({ notifications: data || [], unreadCount, loading: false });
    } catch (err) {
      console.error('Error fetching notifications:', err);
      set({ error: err.message, loading: false });
    }
  },

  markAsRead: async (notificationId) => {
    try {
      const { error } = await supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('id', notificationId);

      if (error) throw error;

      set((state) => {
        const updatedNotifications = state.notifications.map(n => 
          n.id === notificationId ? { ...n, is_read: true } : n
        );
        const unreadCount = updatedNotifications.filter(n => !n.is_read).length;
        return { notifications: updatedNotifications, unreadCount };
      });
    } catch (err) {
      console.error('Error marking notification as read:', err);
    }
  },

  markAllAsRead: async (userId) => {
    if (!userId) return;
    try {
      const { error } = await supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('user_id', userId)
        .eq('is_read', false);

      if (error) throw error;

      set((state) => ({
        notifications: state.notifications.map(n => ({ ...n, is_read: true })),
        unreadCount: 0
      }));
    } catch (err) {
      console.error('Error marking all notifications as read:', err);
    }
  },

  subscribeToNotifications: (userId) => {
    if (!userId) return null;
    
    // Prevent duplicate subscriptions
    const currentSub = get().subscription;
    if (currentSub) return currentSub;

    const channelName = `notifications-user-${userId.substring(0, 8)}`;
    const channel = supabase
      .channel(channelName)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${userId}`,
        },
        async (payload) => {
          console.log('Neural Notification Change:', payload);
          
          if (payload.eventType === 'INSERT') {
            // Fetch the full notification with related data
            const { data, error } = await supabase
              .from('notifications')
              .select(`
                *,
                actor:actor_id (
                  username,
                  avatar_url,
                  full_name
                ),
                video:video_id (
                  thumbnail_url,
                  video_url
                )
              `)
              .eq('id', payload.new.id)
              .maybeSingle();

            if (!error && data) {
              set((state) => ({
                notifications: [data, ...state.notifications],
                unreadCount: state.unreadCount + 1
              }));
            }
          } else if (payload.eventType === 'UPDATE') {
            set((state) => {
              const updatedNotifications = state.notifications.map(n => 
                n.id === payload.new.id ? { ...n, ...payload.new } : n
              );
              const unreadCount = updatedNotifications.filter(n => !n.is_read).length;
              return { notifications: updatedNotifications, unreadCount };
            });
          } else if (payload.eventType === 'DELETE') {
            set((state) => {
              const updatedNotifications = state.notifications.filter(n => n.id !== payload.old.id);
              const unreadCount = updatedNotifications.filter(n => !n.is_read).length;
              return { notifications: updatedNotifications, unreadCount };
            });
          }
        }
      );

    channel.subscribe();
    set({ subscription: channel });

    return channel;
  },

  unsubscribeFromNotifications: () => {
    const sub = get().subscription;
    if (sub) {
      supabase.removeChannel(sub);
      set({ subscription: null });
    }
  },

  dispatchNeuralPulse: async (payload) => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) {
        // skip neural/sync call silently
        return;
      }

      const { data, error } = await supabase.functions.invoke('neural-push-dispatcher', {
        body: payload,
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
      });

      if (error) throw error;
      return data;
    } catch (err) {
      console.error('Neural Pulse Dispatch Failed:', err.message);
      return null;
    }
  }
}));

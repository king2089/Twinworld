import { formatSmartTime } from '../utils/timeFormatter';
import { create } from 'zustand';
import { supabase } from '../utils/supabase';
import { twinAIService } from '../services/twinAIService';

export const useChatStore = create((set, get) => ({
  chats: [],
  messages: [],
  loading: false,
  sending: false,
  typingStates: {},
  presence: {},
  lastTypingSent: 0,

  // 1. Fetch conversations
  fetchChats: async (userId) => {
    set({ loading: true });
    try {
      const { data, error } = await supabase
        .from('messages')
        .select(`
          *,
          sender:sender_id (username, avatar_url),
          receiver:receiver_id (username, avatar_url)
        `)
        .or(`sender_id.eq.${userId},receiver_id.eq.${userId}`)
        .order('created_at', { ascending: false });

      if (error) throw error;

      const chatMap = {};
      data.forEach(msg => {
        const otherUser = msg.sender_id === userId ? msg.receiver : msg.sender;
        const otherUserId = msg.sender_id === userId ? msg.receiver_id : msg.sender_id;
        
        if (!chatMap[otherUserId]) {
          chatMap[otherUserId] = {
            id: otherUserId,
            user: otherUser?.username || 'Twin Node',
            avatar: otherUser?.avatar_url || `https://i.pravatar.cc/150?u=${otherUserId}`,
            lastMessage: msg.is_revoked ? '[Neural Manifestation Revoked]' : msg.content,
            time: formatSmartTime(msg.created_at),
            unread: !msg.is_read && msg.receiver_id === userId,
            isMedia: !!msg.media_url
          };
        }
      });

      set({ chats: Object.values(chatMap), loading: false });
    } catch (err) {
      console.error('Error fetching chats:', err.message);
      set({ loading: false });
    }
  },

  // 2. Fetch thread messages
  fetchMessages: async (userId, otherId) => {
    const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(otherId);
    const isAI = otherId.includes('support') || otherId.includes('ai');
    
    if (!isUUID || isAI) {
      set({ messages: [], loading: false });
      return;
    }

    set({ loading: true });
    try {
      const { data, error } = await supabase
        .from('messages')
        .select('*')
        .or(`and(sender_id.eq.${userId},receiver_id.eq.${otherId}),and(sender_id.eq.${otherId},receiver_id.eq.${userId})`)
        .order('created_at', { ascending: true });

      if (error) throw error;
      set({ messages: data, loading: false });
      
      // Auto-mark as read when opening thread
      get().markAsRead(userId, otherId);
    } catch (err) {
      console.error('Error fetching messages:', err.message);
      set({ loading: false });
    }
  },

  // 3. High-Fidelity Send (Supports Media Pulses)
  sendMessage: async (senderId, receiverId, content, mediaUrl = null, mediaType = null) => {
    const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(receiverId);
    const isAI = receiverId.includes('support') || receiverId.includes('ai');

    if (!isUUID || isAI) {
      const userMsg = {
        id: Math.random().toString(),
        sender_id: senderId,
        receiver_id: receiverId,
        content,
        media_url: mediaUrl,
        media_type: mediaType,
        created_at: new Date().toISOString()
      };
      set({ messages: [...get().messages, userMsg] });

      if (isAI) {
        setTimeout(async () => {
          const aiResponse = await twinAIService.getChatCompletion(get().messages.slice(-5).map(m => ({
            role: m.sender_id === senderId ? 'user' : 'assistant',
            content: m.content
          })));
          const aiMsg = {
            id: Math.random().toString(),
            sender_id: receiverId,
            receiver_id: senderId,
            content: aiResponse,
            created_at: new Date().toISOString(),
            is_ai: true
          };
          set({ messages: [...get().messages, aiMsg] });
        }, 1000);
      }
      return userMsg;
    }

    set({ sending: true });
    try {
      const { data, error } = await supabase
        .from('messages')
        .insert([{
          sender_id: senderId,
          receiver_id: receiverId,
          content,
          media_url: mediaUrl,
          media_type: mediaType
        }])
        .select();

      if (error) throw error;
      set({ messages: [...get().messages, data[0]], sending: false });
      return data[0];
    } catch (err) {
      set({ sending: false });
      throw err;
    }
  },

  // 4. Feature: Neural Transmission Revocation (Unsend)
  deleteMessage: async (messageId) => {
    try {
      const { error } = await supabase
        .from('messages')
        .update({ content: '[Neural Manifestation Revoked]', is_revoked: true })
        .eq('id', messageId);

      if (error) throw error;
      set((state) => ({
        messages: state.messages.map(m => m.id === messageId ? { ...m, content: '[Neural Manifestation Revoked]', is_revoked: true } : m)
      }));
    } catch (err) {
      console.error('Revocation failed:', err);
    }
  },

  // 5. Feature: Read Receipts Manifestation
  markAsRead: async (userId, otherId) => {
    try {
      await supabase
        .from('messages')
        .update({ is_read: true })
        .eq('receiver_id', userId)
        .eq('sender_id', otherId)
        .eq('is_read', false);
    } catch (err) {
      console.warn('Read receipt sync failed');
    }
  },

  // 6. Feature: Intelligent Typing Debounce
  setTypingState: async (userId, receiverId, isTyping) => {
    const now = Date.now();
    // Only send typing signals every 2 seconds to avoid network noise
    if (isTyping && now - get().lastTypingSent < 2000) return;
    
    set({ lastTypingSent: now });
    const channel = supabase.channel(`typing_${receiverId}`);
    channel.subscribe(async (status) => {
      if (status === 'SUBSCRIBED') {
        await channel.send({
          type: 'broadcast',
          event: 'typing',
          payload: { userId, isTyping }
        });
        setTimeout(() => supabase.removeChannel(channel), 3000);
      }
    });
  },

  subscribeToTyping: (userId, onTypingChange) => {
    return supabase
      .channel(`typing_${userId}`)
      .on('broadcast', { event: 'typing' }, (payload) => {
        const { userId: senderId, isTyping } = payload.payload;
        set((state) => ({
          typingStates: { ...state.typingStates, [senderId]: isTyping }
        }));
        if (onTypingChange) onTypingChange(senderId, isTyping);
      })
      .subscribe();
  },

  // 7. Feature: Presence Synchronization
  subscribeToPresence: (userId) => {
    const channel = supabase.channel('online-nodes');
    channel
      .on('presence', { event: 'sync' }, () => {
        const state = channel.presenceState();
        set({ presence: state });
      })
      .on('presence', { event: 'join' }, ({ key, newPresences }) => {
        console.log('Node Joined:', key, newPresences);
      })
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          await channel.track({
            user_id: userId,
            online_at: new Date().toISOString(),
          });
        }
      });
    return channel;
  },

  subscribeToMessages: (userId, onNewMessage) => {
    const channelId = `messages:${userId}`;
    
    // Neural Guard: Remove existing channel to prevent duplicate subscription errors
    const existing = supabase.getChannels().find(c => c.topic === `realtime:${channelId}`);
    if (existing) supabase.removeChannel(existing);

    return supabase
      .channel(channelId)
      .on('postgres_changes', { 
        event: 'INSERT', 
        schema: 'public', 
        table: 'messages',
        filter: `receiver_id=eq.${userId}`
      }, (payload) => {
        onNewMessage(payload.new);
        get().markAsRead(userId, payload.new.sender_id);
      })
      .subscribe();
  },

  addReaction: async (messageId, reaction) => {
    set((state) => ({
      messages: state.messages.map((msg) =>
        msg.id === messageId
          ? { ...msg, reactions: [...(msg.reactions || []), reaction] }
          : msg
      )
    }));
  },

  shareStoryToChat: async (senderId, receiverId, story) => {
    const content = `Shared a story: ${story.caption || 'Neural Manifestation'}`;
    const mediaUrl = story.thumbnail_url || story.video_url;
    
    return get().sendMessage(senderId, receiverId, content, mediaUrl, 'story');
  }
}));

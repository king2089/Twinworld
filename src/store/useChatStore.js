import { formatSmartTime } from '../utils/timeFormatter';
import { create } from 'zustand';
import { supabase } from '../utils/supabase';
import { twinAIService } from '../services/twinAIService';
import {
  formatCallSignalPreview,
  parseCallSignal,
  shouldCallSignalAffectUnread,
} from '../utils/callChannel';

const typingOutbound = new Map();
const typingClearTimers = {};
const typingStopTimers = {};
const messageSubscriberSets = new Map();

let messageChannel = null;
let messageChannelUserId = null;
let typingListenerChannel = null;
let typingListenerUserId = null;
let presenceChannel = null;

function ensureTypingOutbound(receiverId) {
  if (!typingOutbound.has(receiverId)) {
    const channel = supabase.channel(`typing:${receiverId}`, {
      config: { broadcast: { self: false } },
    });
    const entry = { channel, subscribed: false };
    channel.subscribe((status) => {
      if (status === 'SUBSCRIBED') entry.subscribed = true;
    });
    typingOutbound.set(receiverId, entry);
  }
  return typingOutbound.get(receiverId);
}

function broadcastTyping(userId, receiverId, isTyping) {
  const { channel, subscribed } = ensureTypingOutbound(receiverId);
  const payload = {
    type: 'broadcast',
    event: 'typing',
    payload: { userId, isTyping },
  };
  const send = () => channel.send(payload);
  if (subscribed) send();
  else channel.subscribe((status) => {
    if (status === 'SUBSCRIBED') send();
  });

  const stopKey = `${userId}:${receiverId}`;
  clearTimeout(typingStopTimers[stopKey]);
  if (isTyping) {
    typingStopTimers[stopKey] = setTimeout(() => {
      broadcastTyping(userId, receiverId, false);
    }, 3000);
  }
}

export const useChatStore = create((set, get) => ({
  chats: [],
  messages: [],
  loading: false,
  sending: false,
  typingStates: {},
  presence: {},
  lastTypingSent: 0,
  activeThreadId: null,

  upsertChatFromMessage: (userId, msg) => {
    const otherUserId = msg.sender_id === userId ? msg.receiver_id : msg.sender_id;
    const isFromMe = msg.sender_id === userId;
    const signal = parseCallSignal(msg.content);
    const callPreview = formatCallSignalPreview(msg.content);
    const preview = msg.is_revoked
      ? '[Neural Manifestation Revoked]'
      : (callPreview || msg.content);
    const time = formatSmartTime(msg.created_at);
    const { activeThreadId } = get();
    const viewingThread = activeThreadId === otherUserId;
    const isCall = !!signal;

    set((state) => {
      const existing = state.chats.find((c) => c.id === otherUserId);
      const unread = isCall || shouldCallSignalAffectUnread(msg.content)
        ? false
        : viewingThread
          ? false
          : !isFromMe && msg.receiver_id === userId && !msg.is_read;

      const entry = {
        id: otherUserId,
        user: existing?.user || 'Twin Node',
        avatar: existing?.avatar || `https://i.pravatar.cc/150?u=${otherUserId}`,
        lastMessage: preview,
        time,
        unread,
        isMedia: !!msg.media_url,
        isCall,
        callType: signal?.callType,
        callAction: signal?.action,
        callDirection: signal ? (isFromMe ? 'outgoing' : 'incoming') : existing?.callDirection,
      };
      const rest = state.chats.filter((c) => c.id !== otherUserId);
      return { chats: [entry, ...rest] };
    });
  },

  handleRealtimeMessage: (userId, msg) => {
    get().upsertChatFromMessage(userId, msg);

    const partnerId = msg.sender_id === userId ? msg.receiver_id : msg.sender_id;
    const { activeThreadId, messages } = get();

    if (activeThreadId === partnerId) {
      if (!messages.some((m) => m.id === msg.id)) {
        set({ messages: [...messages, msg] });
      }
      if (msg.receiver_id === userId) {
        get().markAsRead(userId, msg.sender_id);
      }
    }
  },

  applyMessageUpdate: (userId, msg) => {
    const partnerId = msg.sender_id === userId ? msg.receiver_id : msg.sender_id;
    const { activeThreadId } = get();

    if (activeThreadId === partnerId) {
      set((state) => ({
        messages: state.messages.map((m) => (m.id === msg.id ? { ...m, ...msg } : m)),
      }));
    }
    get().upsertChatFromMessage(userId, msg);
  },

  clearActiveThread: () => set({ activeThreadId: null }),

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
          const signal = parseCallSignal(msg.content);
          const callPreview = formatCallSignalPreview(msg.content);
          const isFromMe = msg.sender_id === userId;
          chatMap[otherUserId] = {
            id: otherUserId,
            user: otherUser?.username || 'Twin Node',
            avatar: otherUser?.avatar_url || `https://i.pravatar.cc/150?u=${otherUserId}`,
            lastMessage: msg.is_revoked
              ? '[Neural Manifestation Revoked]'
              : (callPreview || msg.content),
            time: formatSmartTime(msg.created_at),
            unread: signal ? false : !msg.is_read && msg.receiver_id === userId,
            isMedia: !!msg.media_url,
            isCall: !!signal,
            callType: signal?.callType,
            callAction: signal?.action,
            callDirection: signal ? (isFromMe ? 'outgoing' : 'incoming') : undefined,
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
      set({ messages: [], loading: false, activeThreadId: null });
      return;
    }

    set({ activeThreadId: otherId, loading: true });
    try {
      const { data, error } = await supabase
        .from('messages')
        .select('*')
        .or(`and(sender_id.eq.${userId},receiver_id.eq.${otherId}),and(sender_id.eq.${otherId},receiver_id.eq.${userId})`)
        .order('created_at', { ascending: true });

      if (error) throw error;
      set({ messages: data, loading: false, activeThreadId: otherId });
      
      get().markAsRead(userId, otherId);
      set((state) => ({
        chats: state.chats.map((c) =>
          c.id === otherId ? { ...c, unread: false } : c
        ),
      }));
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
      const sent = data[0];
      set({ messages: [...get().messages, sent], sending: false });
      get().upsertChatFromMessage(senderId, sent);
      return sent;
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

  // 6. Typing indicators (persistent broadcast channels)
  setTypingState: (userId, receiverId, isTyping) => {
    const now = Date.now();
    if (isTyping && now - get().lastTypingSent < 1500) return;
    set({ lastTypingSent: now });
    broadcastTyping(userId, receiverId, isTyping);
  },

  subscribeToTyping: (userId, onTypingChange) => {
    if (typingListenerChannel && typingListenerUserId === userId) {
      return { unsubscribe: () => {} };
    }
    if (typingListenerChannel) {
      supabase.removeChannel(typingListenerChannel);
      typingListenerChannel = null;
    }

    typingListenerUserId = userId;
    typingListenerChannel = supabase
      .channel(`typing:${userId}`)
      .on('broadcast', { event: 'typing' }, (payload) => {
        const { userId: senderId, isTyping } = payload.payload || {};
        if (!senderId) return;

        set((state) => ({
          typingStates: { ...state.typingStates, [senderId]: isTyping },
        }));

        if (isTyping) {
          clearTimeout(typingClearTimers[senderId]);
          typingClearTimers[senderId] = setTimeout(() => {
            set((state) => ({
              typingStates: { ...state.typingStates, [senderId]: false },
            }));
          }, 4000);
        } else {
          clearTimeout(typingClearTimers[senderId]);
        }

        onTypingChange?.(senderId, isTyping);
      })
      .subscribe();

    return {
      unsubscribe: () => {
        if (typingListenerChannel) {
          supabase.removeChannel(typingListenerChannel);
          typingListenerChannel = null;
          typingListenerUserId = null;
        }
      },
    };
  },

  // 7. Presence — map user_id -> online
  subscribeToPresence: (userId) => {
    if (presenceChannel) return presenceChannel;

    presenceChannel = supabase.channel('online-nodes');
    const syncPresence = () => {
      const state = presenceChannel.presenceState();
      const online = {};
      Object.values(state).forEach((presences) => {
        (presences || []).forEach((p) => {
          if (p.user_id) online[p.user_id] = true;
        });
      });
      set({ presence: online });
    };

    presenceChannel
      .on('presence', { event: 'sync' }, syncPresence)
      .on('presence', { event: 'join' }, syncPresence)
      .on('presence', { event: 'leave' }, syncPresence)
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          await presenceChannel.track({
            user_id: userId,
            online_at: new Date().toISOString(),
          });
          syncPresence();
        }
      });

    return presenceChannel;
  },

  subscribeToMessages: (userId, callbackOrOptions = {}) => {
    const opts = typeof callbackOrOptions === 'function'
      ? { onNewMessage: callbackOrOptions }
      : callbackOrOptions;

    const handler = (msg) => {
      get().handleRealtimeMessage(userId, msg);
      opts.onNewMessage?.(msg);
    };

    if (!messageSubscriberSets.has(userId)) {
      messageSubscriberSets.set(userId, new Set());
    }
    messageSubscriberSets.get(userId).add(handler);

    if (messageChannelUserId !== userId) {
      if (messageChannel) {
        supabase.removeChannel(messageChannel);
        messageChannel = null;
      }
      messageChannelUserId = userId;
      messageChannel = supabase.channel(`messages:${userId}`);

      const dispatch = (payload) => {
        const msg = payload.new;
        messageSubscriberSets.get(userId)?.forEach((fn) => fn(msg));
      };

      const dispatchUpdate = (payload) => {
        const msg = payload.new;
        get().applyMessageUpdate(userId, msg);
        messageSubscriberSets.get(userId)?.forEach((fn) => fn(msg));
      };

      messageChannel
        .on('postgres_changes', {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `receiver_id=eq.${userId}`,
        }, dispatch)
        .on('postgres_changes', {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `sender_id=eq.${userId}`,
        }, dispatch)
        .on('postgres_changes', {
          event: 'UPDATE',
          schema: 'public',
          table: 'messages',
          filter: `receiver_id=eq.${userId}`,
        }, dispatchUpdate)
        .on('postgres_changes', {
          event: 'UPDATE',
          schema: 'public',
          table: 'messages',
          filter: `sender_id=eq.${userId}`,
        }, dispatchUpdate)
        .subscribe();
    }

    return {
      unsubscribe: () => {
        const subs = messageSubscriberSets.get(userId);
        subs?.delete(handler);
        if (subs?.size === 0) {
          messageSubscriberSets.delete(userId);
          if (messageChannel && messageChannelUserId === userId) {
            supabase.removeChannel(messageChannel);
            messageChannel = null;
            messageChannelUserId = null;
          }
        }
      },
    };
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

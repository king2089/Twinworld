import { create } from 'zustand';
import { supabase } from '../utils/supabase';

export const useBlockStore = create((set, get) => ({
  blockedUserIds: [],
  blockedByUserIds: [],
  loading: false,

  fetchBlocks: async (userId) => {
    if (!userId) return;
    set({ loading: true });
    try {
      const [blockedRes, blockedByRes] = await Promise.all([
        supabase.from('blocks').select('blocked_id').eq('blocker_id', userId),
        supabase.from('blocks').select('blocker_id').eq('blocked_id', userId),
      ]);

      if (blockedRes.error) throw blockedRes.error;
      if (blockedByRes.error) throw blockedByRes.error;

      set({
        blockedUserIds: (blockedRes.data || []).map((b) => b.blocked_id),
        blockedByUserIds: (blockedByRes.data || []).map((b) => b.blocker_id),
        loading: false,
      });
    } catch (err) {
      console.error('Error fetching blocks:', err);
      set({ loading: false });
    }
  },

  blockUser: async (blockerId, blockedId) => {
    try {
      const { error } = await supabase
        .from('blocks')
        .insert([{ blocker_id: blockerId, blocked_id: blockedId }]);
      
      if (error) throw error;
      set((state) => ({ blockedUserIds: [...state.blockedUserIds, blockedId] }));
      return true;
    } catch (err) {
      console.error('Error blocking user:', err);
      return false;
    }
  },

  unblockUser: async (blockerId, blockedId) => {
    try {
      const { error } = await supabase
        .from('blocks')
        .delete()
        .eq('blocker_id', blockerId)
        .eq('blocked_id', blockedId);
      
      if (error) throw error;
      set((state) => ({ 
        blockedUserIds: state.blockedUserIds.filter(id => id !== blockedId) 
      }));
      return true;
    } catch (err) {
      console.error('Error unblocking user:', err);
      return false;
    }
  }
}));

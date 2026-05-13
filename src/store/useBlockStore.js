import { create } from 'zustand';
import { supabase } from '../utils/supabase';

export const useBlockStore = create((set, get) => ({
  blockedUserIds: [],
  loading: false,

  fetchBlocks: async (userId) => {
    if (!userId) return;
    set({ loading: true });
    try {
      const { data, error } = await supabase
        .from('blocks')
        .select('blocked_id')
        .eq('blocker_id', userId);
      
      if (error) throw error;
      set({ blockedUserIds: data.map(b => b.blocked_id), loading: false });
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

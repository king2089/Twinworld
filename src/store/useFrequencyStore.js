import { create } from 'zustand';
import { supabase } from '../utils/supabase';

export const useFrequencyStore = create((set, get) => ({
  nodes: [],
  loading: false,
  error: null,

  fetchNodes: async (userId) => {
    if (!userId) return;
    set({ loading: true, error: null });

    try {
      const { data, error } = await supabase
        .from('frequency_nodes')
        .select('*')
        .eq('user_id', userId)
        .order('last_sync', { ascending: false });

      if (error) throw error;
      set({ nodes: data || [], loading: false });
    } catch (err) {
      console.error('Error fetching frequency nodes:', err);
      set({ error: err.message, loading: false });
    }
  },

  registerNode: async (userId, nodeName, nodeType = 'mobile') => {
    if (!userId) return;
    try {
      const { data, error } = await supabase
        .rpc('record_node_sync', {
          p_user_id: userId,
          p_node_name: nodeName,
          p_node_type: nodeType,
          p_ip: '127.0.0.1' // Placeholder or actual if available
        });

      if (error) throw error;
      get().fetchNodes(userId);
      return data;
    } catch (err) {
      console.error('Error registering node:', err);
      return null;
    }
  },

  disconnectNode: async (userId, nodeId) => {
    try {
      const { error } = await supabase
        .from('frequency_nodes')
        .delete()
        .eq('id', nodeId);

      if (error) throw error;
      set((state) => ({
        nodes: state.nodes.filter(n => n.id !== nodeId)
      }));
    } catch (err) {
      console.error('Error disconnecting node:', err);
    }
  }
}));

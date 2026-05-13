import { supabase } from '../utils/supabase';
import { HapticEngine } from '../utils/HapticEngine';

/**
 * Neural Exchange Service (v2.9.0 Foundation)
 * Manages peer-to-peer asset transfers and vibe transmissions.
 */
export const exchangeService = {
  /**
   * Transmit assets between neural nodes.
   */
  async transmitAssets(senderId, receiverId, amount, assetType = 'VIBE') {
    try {
      HapticEngine.impact('HEAVY');
      
      // 1. Manifest the transaction record
      const { data, error } = await supabase.rpc('transmit_neural_assets', {
        p_sender_id: senderId,
        p_receiver_id: receiverId,
        p_amount: amount,
        p_asset_type: assetType
      });

      if (error) throw error;

      HapticEngine.notification('SUCCESS');
      return { success: true, transactionId: data };
    } catch (e) {
      console.error('[ExchangeService] Transmission failed:', e.message);
      HapticEngine.notification('ERROR');
      return { success: false, error: e.message };
    }
  },

  /**
   * Search for available neural nodes (users) for exchange.
   */
  async findNodes(query) {
    const { data, error } = await supabase
      .from('profiles')
      .select('id, username, avatar_url, vibe_color')
      .ilike('username', `%${query}%`)
      .limit(10);

    if (error) return [];
    return data;
  }
};

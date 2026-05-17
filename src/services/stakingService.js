import { supabase } from '../utils/supabase';

export const stakingService = {
  /**
   * Locks Twin Coins for a specified duration to earn resonance yield.
   * Uses the atomic stake_coins RPC to ensure balance validation.
   */
  lockCoins: async (amount, durationDays) => {
    try {
      const { data, error } = await supabase.rpc('stake_coins', {
        p_amount: amount,
        p_duration_days: durationDays
      });

      if (error) throw error;
      return { success: true, data };
    } catch (error) {
      console.error('[Staking Service] Lock Error:', error.message);
      return { success: false, error: error.message };
    }
  },

  /**
   * Fetches all active staked assets for a user.
   */
  fetchStakes: async (userId) => {
    try {
      const { data, error } = await supabase
        .from('staked_assets')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      return { success: true, stakes: data || [] };
    } catch (error) {
      return { success: false, error: error.message };
    }
  },

  /**
   * Calculates current accrued rewards for a staked asset.
   */
  calculateAccruedRewards: (stake) => {
    if (stake.status !== 'locked') return 0;
    
    const startTime = new Date(stake.created_at).getTime();
    const now = Date.now();
    const elapsedDays = (now - startTime) / (1000 * 60 * 60 * 24);
    
    // Formula: (Amount * APY) * (Elapsed Days / 365)
    const annualReward = stake.amount * stake.apy;
    const currentReward = annualReward * (elapsedDays / 365);
    
    return parseFloat(currentReward.toFixed(4));
  },

  /**
   * Claims a matured stake, returning the principal and resonance yield to the wallet.
   */
  claimStake: async (stakeId) => {
    try {
      const { data, error } = await supabase.rpc('claim_stake', {
        p_stake_id: stakeId
      });

      if (error) throw error;
      return { success: true, data };
    } catch (error) {
      console.error('[Staking Service] Claim Error:', error.message);
      return { success: false, error: error.message };
    }
  }
};

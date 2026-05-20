import { create } from 'zustand';
import { supabase } from '../utils/supabase';
import { twinAIService } from '../services/twinAIService';
import { stakingService } from '../services/stakingService';

export const useWalletStore = create((set, get) => ({
  coins: 0,
  earnings: 0,
  storyAiEarnings: 0,
  hubEarnings: 0,
  adManifestCount: 0,
  transactions: [],
  neuralAssets: [], // Manifested for Phase 4
  loading: false,
  lastEarningTime: 0,
  riskLevel: 0, // 0-10 based on velocity
  stakedAssets: [],
  socialCreditScore: 750, // Default baseline
  autoPilotEnabled: false,
  taxReport: null,
  twinCard: null,

  fetchWallet: async (userId) => {
    if (!userId) return;
    set({ loading: true });
    try {
      const [profileRes, bloggerRes, gamerRes, cardRes] = await Promise.all([
        supabase.from('profiles').select('coins, story_ai_earnings, ad_manifest_count').eq('id', userId).maybeSingle(),
        supabase.from('blogger_stats').select('current_balance').eq('user_id', userId).maybeSingle(),
        supabase.from('gamer_stats').select('current_balance').eq('user_id', userId).maybeSingle(),
        supabase.from('twin_cards').select('*').eq('user_id', userId).maybeSingle()
      ]);

      if (profileRes.error) throw profileRes.error;

      const profileData = profileRes.data || {};
      const coinsVal = profileData.coins || 0;
      const storyAiVal = profileData.story_ai_earnings || 0;
      const adCountVal = profileData.ad_manifest_count || 0;

      const bloggerBalance = bloggerRes.data ? parseFloat(bloggerRes.data.current_balance || 0) : 0;
      const gamerBalance = gamerRes.data ? parseFloat(gamerRes.data.current_balance || 0) : 0;

      set({ 
        coins: coinsVal, 
        earnings: bloggerBalance,
        storyAiEarnings: storyAiVal,
        adManifestCount: adCountVal,
        hubEarnings: gamerBalance,
        twinCard: cardRes.data || null,
        loading: false 
      });
      get().fetchTransactions(userId);
      get().fetchStakes(userId);
      get().calculateSocialCredit();
    } catch (err) {
      console.error('Wallet Sync Error:', err.message);
      set({ loading: false });
    }
  },

  fetchTransactions: async (userId) => {
    if (!userId) return;
    try {
      const { data, error } = await supabase
        .from('transactions')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      set({ transactions: data || [] });
    } catch (err) {
      console.error('Fetch Transactions Error:', err.message);
    }
  },

  purchaseCoins: async (userId, coinAmount, price) => {
    try {
      // 1. Fraud Sentry v2.0: Dimensional Velocity Manifestation
      const now = Date.now();
      const recentTx = get().transactions.filter(t => t.type === 'PURCHASE' && (now - new Date(t.created_at).getTime() < 300000)); // Last 5 mins
      
      const totalRecentAmount = recentTx.reduce((sum, t) => sum + (t.amount || 0), 0);
      const velocityRisk = (totalRecentAmount + coinAmount) / 100000; // Risk threshold $1k in 5 mins
      
      if (velocityRisk > 1) {
        set({ riskLevel: Math.min(10, Math.floor(velocityRisk * 10)) });
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        throw new Error('FRAUD_SENTRY: High-velocity manifestation detected. Authorization suspended for 300s.');
      }

      // 2. Authorize credit manifestation
      const newCoins = get().coins + coinAmount;
      set({ coins: newCoins });
      
      await supabase.from('profiles').update({ coins: newCoins }).eq('id', userId);
      await supabase.from('transactions').insert({
        user_id: userId,
        type: 'PURCHASE',
        amount: coinAmount,
        description: `Manifested ${coinAmount} Twin Coins`,
        status: 'COMPLETED'
      });
      
      get().fetchTransactions(userId);
      return true;
    } catch (error) {
      console.error('[Fraud Sentry] Purchase denied:', error.message);
      throw error;
    }
  },

  addCoins: async (userId, amount, reference = 'top-up') => {
    const newTotal = get().coins + amount;
    set({ coins: newTotal });
    
    // 1. Update Profile
    await supabase.from('profiles').update({ coins: newTotal }).eq('id', userId);
    
    // 2. Log Transaction
    await supabase.from('transactions').insert({
      user_id: userId,
      type: 'PURCHASE',
      amount: amount,
      description: `Neural Coin Manifestation (${reference})`,
      status: 'COMPLETED'
    });

    get().fetchTransactions(userId);
  },

  sendGift: async (senderId, receiverId, giftValue, giftName = 'Gift') => {
    try {
      await get().spendCoins(senderId, giftValue, `GIFT_SENT:${giftName}`, receiverId);
      return true;
    } catch (err) {
      console.error('Gift Transaction Error:', err.message);
      return false;
    }
  },

  spendCoins: async (userId, amount, description = 'Neural Exchange', recipientId = null) => {
    const currentCoins = get().coins;
    if (currentCoins < amount) {
      throw new Error('Insufficient Twin Coins');
    }

    const newTotal = currentCoins - amount;
    set({ coins: newTotal });

    try {
      // 1. Update Profile Ledger
      await supabase.from('profiles').update({ coins: newTotal }).eq('id', userId);
      
      // 2. Log Transaction
      await supabase.from('transactions').insert({
        user_id: userId,
        type: 'SPEND',
        amount: -amount,
        description: description,
        recipient_id: recipientId,
        status: 'COMPLETED'
      });

      // 3. If recipient exists, trigger revenue share (80%)
      if (recipientId) {
        const { data: receiverData } = await supabase.from('profiles').select('earnings').eq('id', recipientId).maybeSingle();
        const newEarnings = (receiverData?.earnings || 0) + (amount * 0.8);
        await supabase.from('profiles').update({ earnings: newEarnings }).eq('id', recipientId);
        
        await supabase.from('transactions').insert({
          user_id: recipientId,
          type: 'REWARD',
          amount: amount * 0.8,
          description: `Received ${description} from community`,
          status: 'COMPLETED'
        });
      }

      get().fetchTransactions(userId);
      return true;
    } catch (err) {
      console.error('Spend Coins Error:', err.message);
      // Rollback local state on failure
      set({ coins: currentCoins });
      throw err;
    }
  },

  withdrawEarnings: async (userId, amount) => {
    const currentEarnings = get().earnings;
    if (currentEarnings < amount) throw new Error('Insufficient earnings');

    const { data, error } = await supabase.rpc('withdraw_blogger_earnings', {
      p_user_id: userId,
      p_amount: amount
    });

    if (error) throw error;
    if (!data) throw new Error('Withdrawal rejected by ledger handshake');

    const newTotal = currentEarnings - amount;
    set({ earnings: newTotal });
    get().fetchTransactions(userId);
  },

  addEarnings: async (userId, amount, description = 'Revenue Sharing', isStoryAI = false) => {
    // Phase 5: Sentinel Velocity Gate
    const now = Date.now();
    const lastTime = get().lastEarningTime;
    if (now - lastTime < 100) return; // Prevent rapid-fire manifestation drift

    const currentEarnings = get().earnings;
    const currentStoryAiEarnings = get().storyAiEarnings;
    const currentAdManifestCount = get().adManifestCount;
    
    const newEarningsTotal = currentEarnings + amount;
    const newStoryAiTotal = isStoryAI ? currentStoryAiEarnings + amount : currentStoryAiEarnings;
    const newAdManifestCount = isStoryAI ? currentAdManifestCount + 1 : currentAdManifestCount;
    
    set({ 
      earnings: newEarningsTotal,
      storyAiEarnings: newStoryAiTotal,
      adManifestCount: newAdManifestCount,
      lastEarningTime: now
    });
    
    const updatePayload = { 
      earnings: newEarningsTotal,
      updated_at: new Date().toISOString()
    };
    if (isStoryAI) {
      updatePayload.story_ai_earnings = newStoryAiTotal;
      updatePayload.ad_manifest_count = newAdManifestCount;
    }

    await Promise.all([
      supabase.from('profiles').update(updatePayload).eq('id', userId),
      supabase.from('blogger_stats').update({ current_balance: newEarningsTotal }).eq('user_id', userId)
    ]);
    
    await supabase.from('transactions').insert({
      user_id: userId,
      type: isStoryAI ? 'story_ai_revenue' : 'revenue',
      amount: amount,
      description: description,
      status: 'completed'
    });
  },

  generateWealthReport: async (userId) => {
    try {
      const { transactions, earnings, coins } = get();
      const recentTx = transactions.slice(0, 10).map(t => `${t.type}: ${t.amount}`).join(', ');
      
      const prompt = `
        Analyze this user's financial manifest:
        - Earnings: $${earnings}
        - Twin Coins: ${coins}
        - Recent Activity: ${recentTx}
        
        Provide a sentient, high-fidelity financial audit. 
        Focus on "Revenue Synergy" and "Manifestation Velocity".
        Keep it poetic but informative. Max 60 words.
      `;
      
      const report = await twinAIService.getChatCompletion([{ role: 'user', content: prompt }], 'support');
      return report;
    } catch (error) {
      console.error('[Wealth Oracle Error]', error);
      return "Dimensional drift detected. Your wealth frequencies are stabilizing in the void.";
    }
  },

  calculateAssetValue: async (creatorId, assetType) => {
    try {
      const { data: creator } = await supabase.from('profiles').select('follower_count, total_views').eq('id', creatorId).maybeSingle();
      const globalScarcity = 0.85; // Simulated market saturation
      
      const prompt = `
        Calculate "Dimensional Scarcity" for a ${assetType} by a creator with ${creator?.follower_count || 0} followers.
        Market Saturation: ${globalScarcity}.
        Trend Velocity: +12%.
        Output ONLY a numeric Twin Coin value (500-50000).
      `;
      
      const response = await twinAIService.getChatCompletion([{ role: 'user', content: prompt }], 'default');
      const baseValue = parseInt(response.replace(/[^0-9]/g, '')) || 1000;
      
      // Scarcity Engine Adjustment
      const scarcityMultiplier = 1 + (1 - globalScarcity); 
      return Math.floor(baseValue * scarcityMultiplier);
    } catch (error) {
      return 1500; 
    }
  },

  manifestNeuralAsset: async (userId, assetData) => {
    try {
      const value = await get().calculateAssetValue(userId, assetData.type);
      
      const { data, error } = await supabase.from('neural_assets').insert({
        owner_id: userId,
        type: assetData.type,
        metadata: assetData.metadata,
        base_value: value,
        status: 'active'
      }).select().single();
      
      if (error) throw error;
      set(state => ({ neuralAssets: [data, ...state.neuralAssets] }));
      return data;
    } catch (e) {
      console.error('Asset Manifestation Failed:', e.message);
      return null;
    }
  },

  // --- PHASE 4.1: STAKING & CREDIT ---

  fetchStakes: async (userId) => {
    const result = await stakingService.fetchStakes(userId);
    if (result.success) {
      set({ stakedAssets: result.stakes });
    }
  },

  lockCoins: async (userId, amount, durationDays) => {
    const currentCoins = get().coins;
    if (currentCoins < amount) throw new Error('Insufficient coins for staking');

    set({ loading: true });
    try {
      const result = await stakingService.lockCoins(amount, durationDays);
      if (result.success) {
        // Balance and transactions are updated atomically in the DB
        get().fetchWallet(userId);
      }
      set({ loading: false });
      return result;
    } catch (err) {
      set({ loading: false });
      throw err;
    }
  },

  claimStake: async (userId, stakeId) => {
    set({ loading: true });
    try {
      const result = await stakingService.claimStake(stakeId);

      if (!result.success) throw new Error(result.error);
      
      get().fetchWallet(userId);
      set({ loading: false });
      return { success: true };
    } catch (err) {
      console.error('Claim Stake Error:', err.message);
      set({ loading: false });
      return { success: false, error: err.message };
    }
  },

  calculateSocialCredit: () => {
    const { transactions, coins, earnings } = get();
    
    // Baseline logic for "Financial Resonance Score" (0-1000)
    let score = 500; // Start at midpoint
    
    // 1. Transaction Volume (+1 per tx, max 200)
    score += Math.min(200, transactions.length * 2);
    
    // 2. Wealth Multiplier (+1 per $100 combined value, max 200)
    const totalWealth = (coins / 100) + earnings;
    score += Math.min(200, Math.floor(totalWealth / 10));
    
    // 3. Staking Loyalty (+50 if active stakes)
    if (get().stakedAssets.length > 0) score += 100;
    
    // 4. Fraud Penalty (Risk Level reduction)
    score -= (get().riskLevel * 20);

    set({ socialCreditScore: Math.min(1000, Math.max(0, score)) });
  },

  toggleAutoPilot: () => set(state => ({ autoPilotEnabled: !state.autoPilotEnabled })),

  generateTaxOracleReport: async (userId) => {
    try {
      const { earnings, transactions } = get();
      const annualEarnings = transactions
        .filter(t => t.type === 'revenue' || t.type === 'story_ai_revenue')
        .reduce((sum, t) => sum + (t.amount || 0), 0);
      
      const prompt = `
        Analyze this creator's neural revenue for tax compliance:
        - Total Annual Manifestation: $${annualEarnings}
        - Current Wallet Earnings: $${earnings}
        - Status: ${annualEarnings > 600 ? '1099-NEC Threshold Reached' : 'Below Threshold'}
        
        Provide a concise "Tax Oracle" summary. Mention estimated dimensional withholding (simulated 15%) and compliance status. Keep it professional but within the Twin World lore. Max 50 words.
      `;
      
      const report = await twinAIService.getChatCompletion([{ role: 'user', content: prompt }], 'support');
      set({ taxReport: report });
      return report;
    } catch (error) {
      console.error('[Tax Oracle Error]', error);
      return "The Tax Oracle is currently calibrating in the void.";
    }
  },

  // --- PHASE 4.2: BATCH MANIFESTATION ---

  burstManifest: async (userId, recipientIds, amountPerNode) => {
    const totalAmount = amountPerNode * recipientIds.length;
    if (get().coins < totalAmount) throw new Error('Insufficient coins for burst manifestation');

    set({ loading: true });
    try {
      // Execute in a single "pulse" (batch update)
      const { error } = await supabase.rpc('burst_manifest_coins', {
        sender_id: userId,
        recipient_ids: recipientIds,
        amount_per_node: amountPerNode
      });

      if (error) throw error;

      set(state => ({ coins: state.coins - totalAmount }));
      get().fetchWallet(userId);
      set({ loading: false });
      return { success: true };
    } catch (err) {
      set({ loading: false });
      return { success: false, error: err.message };
    }
  },

  purchaseSubscription: async (creatorId, tierId) => {
    set({ loading: true });
    try {
      const { error } = await supabase.rpc('purchase_subscription', {
        p_creator_id: creatorId,
        p_tier_id: tierId
      });

      if (error) throw error;
      
      const authStore = require('./useAuthStore').useAuthStore;
      const userId = authStore.getState().user?.id;
      if (userId) get().fetchWallet(userId);
      
      set({ loading: false });
      return { success: true };
    } catch (err) {
      console.error('Subscription Manifestation Error:', err.message);
      set({ loading: false });
      return { success: false, error: err.message };
    }
  },

  checkSubscriptionStatus: async (userId, creatorId) => {
    try {
      const { data, error } = await supabase
        .from('creator_subscriptions')
        .select('status, expires_at')
        .eq('subscriber_id', userId)
        .eq('creator_id', creatorId)
        .eq('status', 'active')
        .gt('expires_at', new Date().toISOString())
        .maybeSingle();

      if (error) throw error;
      return !!data;
    } catch (err) {
      return false;
    }
  },

  claimHubEarnings: async (userId) => {
    const hubBalance = get().hubEarnings;
    if (hubBalance <= 0) throw new Error('No Hub earnings available to claim');

    set({ loading: true });
    try {
      const { data, error } = await supabase.rpc('claim_hub_earnings', {
        p_user_id: userId
      });

      if (error) throw error;
      if (!data) throw new Error('Claim rejected by ledger handshake');

      const newEarningsTotal = get().earnings + hubBalance;
      set({
        earnings: newEarningsTotal,
        hubEarnings: 0,
        loading: false
      });

      get().fetchTransactions(userId);
      return true;
    } catch (err) {
      set({ loading: false });
      console.error('Claim Hub Earnings Error:', err.message);
      throw err;
    }
  },

  swapTwinCredits: async (userId, tcAmount, usdAmount) => {
    set({ loading: true });
    try {
      const { data, error } = await supabase.rpc('execute_tc_swap', {
        p_user_id: userId,
        p_tc_amount: tcAmount,
        p_usd_amount: usdAmount
      });

      if (error) throw error;
      if (!data) throw new Error('Conversion rejected by ledger handshake');

      set({
        coins: get().coins - tcAmount,
        earnings: get().earnings + usdAmount,
        loading: false
      });

      get().fetchTransactions(userId);
      return true;
    } catch (err) {
      set({ loading: false });
      console.error('Swap TwinCredits Error:', err.message);
      throw err;
    }
  },

  withdrawTwinCredits: async (userId, tcAmount, usdAmount) => {
    set({ loading: true });
    try {
      const { data, error } = await supabase.rpc('execute_tc_withdrawal', {
        p_user_id: userId,
        p_tc_amount: tcAmount,
        p_usd_amount: usdAmount
      });

      if (error) throw error;
      if (!data) throw new Error('Withdrawal rejected by ledger handshake');

      set({
        coins: get().coins - tcAmount,
        loading: false
      });

      get().fetchTransactions(userId);
      return true;
    } catch (err) {
      set({ loading: false });
      console.error('Withdraw TwinCredits Error:', err.message);
      throw err;
    }
  },

  boostTwinCredits: async (userId, tcAmount) => {
    set({ loading: true });
    try {
      const { data, error } = await supabase.rpc('execute_tc_boost', {
        p_user_id: userId,
        p_tc_amount: tcAmount
      });

      if (error) throw error;
      if (!data) throw new Error('Boost activation rejected by ledger handshake');

      set({
        coins: get().coins - tcAmount,
        loading: false
      });

      get().fetchTransactions(userId);
      return true;
    } catch (err) {
      set({ loading: false });
      console.error('Boost TwinCredits Error:', err.message);
      throw err;
    }
  },

  applyForTwinCard: async (userId, cardHolder, limit) => {
    set({ loading: true });
    try {
      // Generate realistic card credentials
      const cardNumber = '4532 ' + 
        Math.floor(1000 + Math.random() * 9000) + ' ' + 
        Math.floor(1000 + Math.random() * 9000) + ' ' + 
        Math.floor(1000 + Math.random() * 9000);
      const expirationDate = '12/' + (new Date().getFullYear() + 5 - 2000);
      const cvv = Math.floor(100 + Math.random() * 900).toString();

      const { data, error } = await supabase.from('twin_cards').insert([{
        user_id: userId,
        card_number: cardNumber,
        expiration_date: expirationDate,
        cvv: cvv,
        card_holder: cardHolder || 'NEURAL CITIZEN',
        card_type: 'TWINWORLD CREDIT',
        status: 'ACTIVE',
        is_free: false
      }]).select().maybeSingle();

      if (error) throw error;
      set({ twinCard: data || null, loading: false });
      return true;
    } catch (err) {
      set({ loading: false });
      console.error('Apply for Twin Card Error:', err.message);
      throw err;
    }
  },

  toggleCardFreezeState: async (userId, cardId, isFrozen) => {
    set({ loading: true });
    try {
      const status = isFrozen ? 'FROZEN' : 'ACTIVE';
      const { data, error } = await supabase.from('twin_cards')
        .update({ status: status })
        .eq('id', cardId)
        .select()
        .maybeSingle();

      if (error) throw error;
      set({ twinCard: data || null, loading: false });
      return true;
    } catch (err) {
      set({ loading: false });
      console.error('Toggle Card Freeze Error:', err.message);
      throw err;
    }
  }
}));

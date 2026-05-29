import { create } from 'zustand';
import * as Haptics from 'expo-haptics';
import { supabase } from '../utils/supabase';
import { twinAIService } from '../services/twinAIService';
import {
  validateApplicantLegalName,
  runAICardUnderwriting,
  buildUnderwritingAuditSteps,
  parseRequestedLimit,
} from '../utils/cardApplication';
import { stakingService } from '../services/stakingService';
import { mergeLedgerFeed } from '../utils/walletLedger';
import { fetchWalletBalanceSnapshot } from '../utils/walletBalances';
import { toWalletNetworkError, isMissingRpcError } from '../utils/instantPayDaily';
import { resetInstantPayClaimNotify } from '../services/instantPayClaimNotify';
import {
  PAYOUT_METHODS,
  calculateWithdrawTotals,
} from '../utils/withdrawPayout';
import { executeCreatorPayout } from '../services/creatorPayoutService';
import { neuralSecurityService } from '../services/neuralSecurityService';

/** One realtime channel per user — avoids ".on() after subscribe()" when multiple screens mount. */
let walletSyncChannel = null;
let walletSyncUserId = null;
const walletSyncListeners = new Set();

function notifyWalletSyncListeners() {
  walletSyncListeners.forEach((cb) => {
    try {
      cb?.();
    } catch (err) {
      console.warn('[Wallet] sync listener error:', err?.message || err);
    }
  });
}

function teardownWalletSyncChannel() {
  if (walletSyncChannel) {
    supabase.removeChannel(walletSyncChannel);
    walletSyncChannel = null;
  }
  walletSyncUserId = null;
}

function ensureWalletSyncChannel(userId) {
  if (walletSyncChannel && walletSyncUserId === userId) return;

  teardownWalletSyncChannel();
  walletSyncUserId = userId;

  const onChange = () => notifyWalletSyncListeners();
  const filter = (col) => `${col}=eq.${userId}`;

  walletSyncChannel = supabase
    .channel(`wallet_sync:${userId}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'transactions', filter: filter('user_id') }, onChange)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'wallet_transactions', filter: filter('user_id') }, onChange)
    .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'profiles', filter: filter('id') }, onChange)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'blogger_stats', filter: filter('user_id') }, onChange)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'gamer_stats', filter: filter('user_id') }, onChange)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'creator_payouts', filter: filter('user_id') }, onChange)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'twin_cards', filter: filter('user_id') }, onChange)
    .subscribe();
}

export const useWalletStore = create((set, get) => ({
  coins: 0,
  earnings: 0,
  artistEarnings: 0,
  creatorEarnings: 0,
  storyAiEarnings: 0,
  hubEarnings: 0,
  hubPoolUsd: 0,
  pendingInstantPayUsd: 0,
  instantPayStatus: null,
  adManifestCount: 0,
  transactions: [],
  ledgerFeed: [],
  neuralAssets: [], // Manifested for Phase 4
  loading: false,
  lastEarningTime: 0,
  riskLevel: 0, // 0-10 based on velocity
  stakedAssets: [],
  socialCreditScore: 750, // Default baseline
  autoPilotEnabled: false,
  taxReport: null,
  twinCard: null,

  fetchWallet: async (userId, profile = null) => {
    if (!userId) return;
    set({ loading: true });
    try {
      const authProfile = profile || require('./useAuthStore').useAuthStore.getState()?.profile;
      const [balancePack, cardRes] = await Promise.all([
        fetchWalletBalanceSnapshot(supabase, userId, authProfile),
        supabase.from('twin_cards').select('*').eq('user_id', userId).maybeSingle(),
      ]);

      const { snapshot, profileData, instantPayStatus } = balancePack;
      const pd = profileData || {};

      set({
        coins: pd.coins || 0,
        earnings: snapshot.settledUsd,
        artistEarnings: snapshot.artistUsd,
        creatorEarnings: snapshot.creatorUsd,
        storyAiEarnings: pd.story_ai_earnings || 0,
        adManifestCount: pd.ad_manifest_count || 0,
        hubEarnings: snapshot.claimableUsd,
        hubPoolUsd: snapshot.hubPoolUsd,
        pendingInstantPayUsd: snapshot.pendingAccrualUsd,
        instantPayStatus,
        twinCard: cardRes?.data || null,
        loading: false,
      });
      await get().fetchLedgerFeed(userId);
      get().fetchStakes(userId);
      get().calculateSocialCredit();
    } catch (err) {
      console.error('Wallet Sync Error:', err.message);
      set({ loading: false });
    }
  },

  fetchTransactions: async (userId) => {
    await get().fetchLedgerFeed(userId);
  },

  fetchLedgerFeed: async (userId) => {
    if (!userId) return;
    try {
      const [txRes, walletRes] = await Promise.all([
        supabase
          .from('transactions')
          .select('*')
          .eq('user_id', userId)
          .order('created_at', { ascending: false }),
        supabase
          .from('wallet_transactions')
          .select('*')
          .eq('user_id', userId)
          .order('created_at', { ascending: false }),
      ]);

      if (txRes.error) throw txRes.error;
      if (walletRes.error) console.warn('[Wallet] wallet_transactions:', walletRes.error.message);

      const transactions = txRes.data || [];
      const walletTransactions = walletRes.data || [];
      set({
        transactions,
        ledgerFeed: mergeLedgerFeed({ transactions, walletTransactions }),
      });
    } catch (err) {
      console.error('Fetch Ledger Feed Error:', err.message);
    }
  },

  refreshWallet: async (userId) => {
    if (!userId) return;
    await get().fetchWallet(userId);
  },

  subscribeToWalletSync: (userId, onSync) => {
    if (!userId) return { unsubscribe: () => {} };

    if (onSync) walletSyncListeners.add(onSync);
    ensureWalletSyncChannel(userId);

    return {
      unsubscribe: () => {
        if (onSync) walletSyncListeners.delete(onSync);
        if (walletSyncListeners.size === 0) {
          teardownWalletSyncChannel();
        }
      },
    };
  },

  purchaseCoins: async (userId, coinAmount, price, options = {}) => {
    try {
      if (!options.skipVelocityCheck) {
        const audit = await neuralSecurityService.auditEconomicVelocity(
          userId,
          coinAmount,
          'COIN_RECHARGE',
        );
        if (audit.blocked) {
          set({ riskLevel: Math.min(10, 8) });
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
          throw new Error('FRAUD_SENTRY: High-velocity manifestation detected. Authorization suspended for 300s.');
        }
      }

      const newCoins = get().coins + coinAmount;
      set({ coins: newCoins });

      await supabase.from('profiles').update({ coins: newCoins }).eq('id', userId);
      await supabase.from('transactions').insert({
        user_id: userId,
        type: 'PURCHASE',
        amount: coinAmount,
        description: `Manifested ${coinAmount} Twin Coins ($${price})`,
        status: 'COMPLETED',
      });

      await supabase.from('wallet_transactions').insert({
        user_id: userId,
        amount: coinAmount,
        type: 'recharge',
        status: 'completed',
        metadata: { price_usd: price, pack: options.packId ?? null },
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
      const audit = await neuralSecurityService.auditEconomicVelocity(
        senderId,
        giftValue,
        'GIFT_MANIFESTATION',
      );
      if (audit.blocked) {
        throw new Error(audit.reason || 'FRAUD_SENTRY: Gift rate limit exceeded.');
      }
      await get().spendCoins(senderId, giftValue, `GIFT_SENT:${giftName}`, receiverId, {
        skipVelocityCheck: true,
      });
      return true;
    } catch (err) {
      console.error('Gift Transaction Error:', err.message);
      throw err;
    }
  },

  spendCoins: async (userId, amount, description = 'Neural Exchange', recipientId = null, options = {}) => {
    const currentCoins = get().coins;
    if (currentCoins < amount) {
      const err = new Error('Insufficient Twin Coins');
      err.code = 'INSUFFICIENT_COINS';
      throw err;
    }

    if (!options.skipVelocityCheck) {
      const audit = await neuralSecurityService.auditEconomicVelocity(userId, amount, 'COIN_SPEND');
      if (audit.blocked) {
        throw new Error(audit.reason || 'FRAUD_SENTRY: Spend rate limit exceeded.');
      }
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
        const { data: receiverData } = await supabase
          .from('profiles')
          .select('earnings, artist_mode_active, creator_mode_active, gamer_mode_active, blogger_mode_active')
          .eq('id', recipientId)
          .maybeSingle();

        const usdReward = (amount * 0.8) * 0.01;
        const newEarnings = (receiverData?.earnings || 0) + usdReward;
        
        await supabase.from('profiles').update({ earnings: newEarnings }).eq('id', recipientId);

        if (receiverData?.artist_mode_active) {
          const { data: stats } = await supabase.from('artist_stats').select('current_balance').eq('user_id', recipientId).maybeSingle();
          const newBal = (stats?.current_balance || 0) + usdReward;
          await supabase.from('artist_stats').upsert({ user_id: recipientId, current_balance: newBal }, { onConflict: 'user_id' });
        } else if (receiverData?.creator_mode_active) {
          const { data: stats } = await supabase.from('creator_stats').select('current_balance').eq('user_id', recipientId).maybeSingle();
          const newBal = (stats?.current_balance || 0) + usdReward;
          await supabase.from('creator_stats').upsert({ user_id: recipientId, current_balance: newBal }, { onConflict: 'user_id' });
        } else if (receiverData?.gamer_mode_active) {
          const { data: stats } = await supabase.from('gamer_stats').select('current_balance').eq('user_id', recipientId).maybeSingle();
          const newBal = (stats?.current_balance || 0) + usdReward;
          await supabase.from('gamer_stats').upsert({ user_id: recipientId, current_balance: newBal }, { onConflict: 'user_id' });
        } else {
          const { data: stats } = await supabase.from('blogger_stats').select('current_balance').eq('user_id', recipientId).maybeSingle();
          const newBal = (stats?.current_balance || 0) + usdReward;
          await supabase.from('blogger_stats').upsert({ user_id: recipientId, current_balance: newBal }, { onConflict: 'user_id' });
        }
        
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

  withdrawEarnings: async (userId, amount, options = {}) => {
    if (get().isWalletActionBlocked()) {
      throw new Error('FRAUD_SENTRY: High-risk node — withdrawals paused. Retry in a few minutes.');
    }

    const method = options.method === PAYOUT_METHODS.INSTANT
      ? PAYOUT_METHODS.INSTANT
      : PAYOUT_METHODS.STANDARD;
    const totals = calculateWithdrawTotals(amount, method, userId);
    const currentEarnings = get().earnings;

    if (currentEarnings < totals.totalDebit) {
      throw new Error(
        totals.fee > 0
          ? `Insufficient balance. Need $${totals.totalDebit.toFixed(2)} ($${totals.payoutAmount.toFixed(2)} + $${totals.fee.toFixed(2)} instant pay fee).`
          : 'Insufficient earnings'
      );
    }

    const payout = await executeCreatorPayout({
      amount: totals.payoutAmount,
      payoutMethod: totals.method,
      fee: totals.fee,
    });

    const newTotal = currentEarnings - totals.totalDebit;
    set({ earnings: newTotal });
    get().fetchTransactions(userId);
    return {
      ...totals,
      stripePayoutId: payout.stripe_payout_id,
      stripeStatus: payout.stripe_status,
      arrivalDate: payout.arrival_date,
      message: payout.message,
    };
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
    
    // 4. Fraud Penalty (Risk Level reduction) — capped so new wallets can still apply
    score -= Math.min(120, get().riskLevel * 12);

    // Floor: wallet holders always qualify for card underwriting tiering
    set({ socialCreditScore: Math.min(1000, Math.max(500, score)) });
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

  claimInstantPay: async (userId, { earlyPay = false } = {}) => {
    if (get().isWalletActionBlocked()) {
      throw new Error('FRAUD_SENTRY: High-risk node — claims paused. Retry in a few minutes.');
    }
    const claimable = get().hubEarnings;
    if (claimable <= 0) throw new Error('No Instant Pay earnings available to claim');

    set({ loading: true });
    try {
      const { data, error } = await supabase.rpc('claim_instant_pay_daily', {
        p_user_id: userId,
        p_early_pay: !!earlyPay,
      });

      if (error) {
        if (isMissingRpcError(error)) {
          return get().claimHubEarningsLegacy(userId);
        }
        throw error;
      }

      const payout = parseFloat(data?.payout_usd ?? data?.amount ?? claimable) || claimable;
      set({
        earnings: (get().earnings || 0) + payout,
        hubEarnings: 0,
        hubPoolUsd: 0,
        pendingInstantPayUsd: 0,
        loading: false,
      });

      await resetInstantPayClaimNotify(userId);
      await get().fetchWallet(userId);
      return data;
    } catch (err) {
      set({ loading: false });
      console.error('Claim Instant Pay Error:', err?.message || err);
      throw toWalletNetworkError(err);
    }
  },

  /** Legacy: hub pool only (no pending_instant_pay). Used when RPC missing. */
  claimHubEarningsLegacy: async (userId) => {
    const { data, error } = await supabase.rpc('claim_hub_earnings', { p_user_id: userId });
    if (error) throw error;
    if (!data) throw new Error('Claim rejected by ledger handshake');
    await get().fetchWallet(userId);
    return true;
  },

  claimHubEarnings: async (userId) => get().claimInstantPay(userId, { earlyPay: false }),

  isWalletActionBlocked: () => {
    const { riskLevel } = get();
    return riskLevel >= 8;
  },

  swapTwinCredits: async (userId, tcAmount, usdAmount) => {
    if (get().isWalletActionBlocked()) {
      throw new Error('FRAUD_SENTRY: High-risk node — conversions paused. Retry in a few minutes.');
    }
    set({ loading: true });
    try {
      const { data, error } = await supabase.rpc('execute_tc_swap', {
        p_user_id: userId,
        p_tc_amount: tcAmount,
        p_usd_amount: usdAmount
      });

      if (error) throw error;
      if (!data) throw new Error('Conversion rejected by ledger handshake');

      await get().fetchWallet(userId);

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

  applyForTwinCard: async (userId, application = {}, profile = null) => {
    const {
      legalName,
      requestedLimit = '$5,000',
      incomeRange = '$50k-$100k',
      onAuditLog,
      verifiedLegalName = '',
    } = typeof application === 'string'
      ? { legalName: application, requestedLimit: profile, verifiedLegalName: '' }
      : application;

    const nameCheck = validateApplicantLegalName(legalName, verifiedLegalName);
    if (!nameCheck.ok) {
      throw new Error(nameCheck.message);
    }

    const holderName = nameCheck.entered.toUpperCase();
    get().calculateSocialCredit();
    const socialCreditScore = get().socialCreditScore ?? 750;
    const identityVerified = Boolean(verifiedLegalName) || nameCheck.needsProfileSave;

    set({ loading: true });
    try {
      if (nameCheck.needsProfileSave) {
        const { error: profileErr } = await supabase
          .from('profiles')
          .update({ full_name: nameCheck.entered, updated_at: new Date().toISOString() })
          .eq('id', userId);
        if (profileErr) throw profileErr;
      }

      const aiResult = await runAICardUnderwriting({
        userId,
        legalName: nameCheck.entered,
        requestedLimit,
        incomeRange,
        socialCreditScore,
        username: profile?.username,
        identityVerified,
      });

      const auditSteps = buildUnderwritingAuditSteps(aiResult, nameCheck.entered);
      for (const step of auditSteps) {
        onAuditLog?.(step.text);
        await new Promise((r) => setTimeout(r, step.delay));
      }

      if (!aiResult.approved) {
        throw new Error(aiResult.reason || 'Application not approved by Twin AI Sentinel.');
      }

      const approvedLimit = aiResult.creditLimit || parseRequestedLimit(requestedLimit);
      const cardNumber =
        '4532 ' +
        Math.floor(1000 + Math.random() * 9000) +
        ' ' +
        Math.floor(1000 + Math.random() * 9000) +
        ' ' +
        Math.floor(1000 + Math.random() * 9000);
      const expirationDate = '12/' + (new Date().getFullYear() + 5 - 2000);
      const cvv = Math.floor(100 + Math.random() * 900).toString();

      const { data, error } = await supabase
        .from('twin_cards')
        .insert([
          {
            user_id: userId,
            card_number: cardNumber,
            expiration_date: expirationDate,
            cvv,
            card_holder: holderName,
            card_type: 'TWINWORLD CREDIT',
            status: 'ACTIVE',
            is_free: false,
            credit_limit: approvedLimit,
            approved_at: new Date().toISOString(),
          },
        ])
        .select()
        .maybeSingle();

      if (error) throw error;
      set({ twinCard: data || null, loading: false });
      return { twinCard: data, aiResult, approvedLimit };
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

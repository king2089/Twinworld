import { supabase } from '../utils/supabase';

/**
 * Payment Service for Clover 2.0
 * Handles Stripe Payment Intent creation via Supabase Edge Functions
 */
export const paymentService = {
  /**
   * Create a Stripe Payment Intent
   * @param {number} amount - Amount in cents (e.g., 500 for $5.00)
   * @param {string} currency - Currency code (default: 'usd')
   * @returns {Promise<{clientSecret: string, error: string}>}
   */
  createPaymentIntent: async (amount, currency = 'usd') => {
    try {
      const { data, error } = await supabase.functions.invoke('create-payment-intent', {
        body: { amount, currency },
      });

      if (error) {
        console.error('Payment Intent Error:', error);
        return { error: error.message };
      }

      return { clientSecret: data.clientSecret };
    } catch (err) {
      console.error('Payment Service Exception:', err);
      return { error: 'Failed to initialize payment.' };
    }
  },

  /** Platform coin purchase — does not require Stripe Connect on the buyer. */
  createCoinPurchaseIntent: async (amountCents, metadata = {}) => {
    try {
      const { data, error } = await supabase.functions.invoke('create-coin-purchase-intent', {
        body: { amount: amountCents, currency: 'usd', ...metadata },
      });

      if (error) {
        return { error: error.message };
      }
      if (data?.error) {
        return { error: data.error };
      }
      return { clientSecret: data?.clientSecret };
    } catch (err) {
      console.warn('[Payment] create-coin-purchase-intent:', err?.message);
      return { error: err?.message || 'Failed to initialize coin purchase.' };
    }
  },

  /**
   * Send a Virtual Gift (Twin Coins via wallet store — use economicService.sendGift in UI).
   * @deprecated Prefer economicService + useWalletStore.sendGift
   */
  sendGift: async (receiverId, giftType, value) => {
    try {
      // 0. Economic Hardening: Audit Velocity & Risk
      const { neuralSecurityService } = require('./neuralSecurityService');
      const { user } = require('../store/useAuthStore').useAuthStore.getState();
      
      const audit = await neuralSecurityService.auditEconomicVelocity(user?.id, value, 'GIFT_MANIFESTATION');
      if (audit.blocked) {
        return { error: audit.reason };
      }

      // 1. Attempt internal wallet transfer first via RPC
      const { data, error: rpcError } = await supabase.rpc('send_vibe_gift', {
        target_user_id: receiverId,
        gift_amount: value,
        gift_type: giftType
      });

      if (!rpcError && data?.success) {
        return { success: true };
      }

      // 2. If internal transfer fails (e.g., insufficient funds), trigger Stripe
      const { clientSecret, error } = await paymentService.createPaymentIntent(value * 100);
      if (error) throw new Error(error);

      return { clientSecret };
    } catch (err) {
      console.error('Send Gift Error:', err);
      return { error: err.message };
    }
  },

  /**
   * Get Stripe Connect Onboarding Link
   * @param {string} userId - User ID
   * @param {string} email - User Email
   */
  getConnectLink: async (userId, email) => {
    try {
      const { data, error } = await supabase.functions.invoke('stripe-get-connect-link', {
        body: { userId, email }
      });

      if (error) throw error;
      return { url: data.url, accountId: data.accountId };
    } catch (err) {
      console.error('Connect Link Error:', err);
      return { error: err.message };
    }
  }
};

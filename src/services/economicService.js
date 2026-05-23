import { neuralSecurityService } from './neuralSecurityService';
import { paymentService } from './paymentService';

/**
 * Twin World economic layer — wallet setup, recharge, and gifting.
 */
export const economicService = {
  /** Load wallet + ledger for the signed-in node. */
  async setup(userId, fetchWallet) {
    if (!userId) return { ready: false, reason: 'NO_USER' };
    await fetchWallet?.(userId);
    return { ready: true };
  },

  /** FraudSentry gate before spend or recharge. */
  async assertCanTransact(userId, amount, context = 'TRANSACTION') {
    if (!userId) {
      const err = new Error('Sign in to use your Twin Wallet.');
      err.code = 'AUTH_REQUIRED';
      throw err;
    }
    const audit = await neuralSecurityService.auditEconomicVelocity(userId, amount, context);
    if (audit.blocked) {
      const err = new Error(audit.reason || 'Velocity gating active. Try again in a few minutes.');
      err.code = 'FRAUD_SENTRY';
      throw err;
    }
    return audit;
  },

  isFraudError(error) {
    const msg = error?.message || '';
    return error?.code === 'FRAUD_SENTRY' || msg.includes('FRAUD_SENTRY') || msg.includes('Velocity Gating');
  },

  isInsufficientCoins(error) {
    const msg = error?.message || '';
    return error?.code === 'INSUFFICIENT_COINS' || msg.includes('Insufficient Twin Coins');
  },

  /**
   * Send a gift in Twin Coins (delegates to wallet store spendCoins path).
   */
  async sendGift({ senderId, receiverId, coinAmount, giftName, sendGiftFn, currentCoins }) {
    if (!senderId || !receiverId) {
      return { success: false, error: 'Missing sender or recipient.' };
    }
    if ((currentCoins ?? 0) < coinAmount) {
      return { success: false, error: 'INSUFFICIENT_COINS', needsRecharge: true };
    }

    try {
      await sendGiftFn(senderId, receiverId, coinAmount, giftName);
      return { success: true };
    } catch (e) {
      if (this.isInsufficientCoins(e)) {
        return { success: false, error: e.message, needsRecharge: true };
      }
      return { success: false, error: e.message, fraud: this.isFraudError(e) };
    }
  },

  /**
   * Recharge Twin Coins — Stripe Payment Sheet when available, else ledger credit (dev / fallback).
   */
  async recharge({ userId, pack, purchaseCoins, stripe }) {
    const { initPaymentSheet, presentPaymentSheet } = stripe || {};
    await this.assertCanTransact(userId, pack.coins, 'COIN_RECHARGE');

    let paidViaStripe = false;

    if (initPaymentSheet && presentPaymentSheet && pack.priceCents) {
      const { clientSecret, error } = await paymentService.createCoinPurchaseIntent(pack.priceCents, {
        pack_id: pack.id,
        coin_amount: String(pack.coins),
      });

      if (error || !clientSecret) {
        if (__DEV__) {
          console.warn('[DEV] Edge function failed, bypassing Stripe to allow testing.', error);
          // Alert user that we are bypassing since Stripe isn't configured on the backend
          paidViaStripe = false;
        } else {
          throw new Error(error || 'Failed to initialize payment intent from server.');
        }
      } else {
        const { error: initError } = await initPaymentSheet({
          paymentIntentClientSecret: clientSecret,
          merchantDisplayName: 'Twin World',
          applePay: { merchantCountryCode: 'US' },
          googlePay: { merchantCountryCode: 'US', testEnv: __DEV__ },
        });
        if (initError) throw initError;

        const { error: presentError } = await presentPaymentSheet();
        if (presentError) {
          if (presentError.code === 'Canceled') {
            return { success: false, canceled: true };
          }
          throw presentError;
        }
        paidViaStripe = true;
      }
    } else if (!__DEV__ && stripe) {
       throw new Error("Stripe is required for recharging in this environment.");
    }

    await purchaseCoins(userId, pack.coins, pack.price, {
      skipVelocityCheck: true,
      packId: pack.id,
      paidViaStripe,
    });
    return { success: true, paidViaStripe };
  },
};

import { supabase } from '../utils/supabase';
import { parseStripeInvokeError } from '../utils/stripeLogger';

/**
 * Sends a real Stripe Connect payout to the creator's linked bank, then debits the app ledger.
 */
export async function executeCreatorPayout({ amount, payoutMethod, fee = 0 }) {
  const { data, error } = await supabase.functions.invoke('execute-creator-payout', {
    method: 'POST',
    body: {
      amount,
      payout_method: payoutMethod,
      fee,
    },
  });

  if (error) {
    const message = await parseStripeInvokeError(error);
    throw new Error(message);
  }

  if (data?.error) {
    const err = new Error(data.error);
    err.code = data.code;
    
    // Intercept the platform balance error to explain Stripe Test Mode setup
    if (data.code === 'INSUFFICIENT_PLATFORM_BALANCE' && __DEV__) {
      err.message = "Stripe Test Mode requires you to manually add test funds to your Platform Balance before you can pay out connected accounts. Go to your Stripe Dashboard -> Balances -> Add to balance (use a test bank account) to fund payouts.";
    }
    
    throw err;
  }

  return data;
}

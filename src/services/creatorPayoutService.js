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
    throw err;
  }

  return data;
}

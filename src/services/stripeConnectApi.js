import { supabase } from '../utils/supabase';
import { useAuthStore } from '../store/useAuthStore';
import { parseStripeInvokeError, stripeError, stripeLog } from '../utils/stripeLogger';
import { getStripeConnectWebUrls } from './stripeConnectUrls';

export async function fetchStripeOnboardingUrl(urls = {}) {
  const user = useAuthStore.getState().user;
  if (!user) {
    return { success: false, error: 'No authenticated user found' };
  }

  const webUrls = getStripeConnectWebUrls(urls);

  try {
    const { data, error } = await supabase.functions.invoke('stripe-get-connect-link', {
      method: 'POST',
      body: {
        refresh_url: webUrls.refresh_url,
        return_url: webUrls.return_url,
      },
    });

    if (error) {
      const message = await parseStripeInvokeError(error);
      stripeError('Connect link failed', message);
      return { success: false, error: message };
    }

    stripeLog('Connect onboarding URL ready');
    return { success: true, url: data.url };
  } catch (error) {
    const message =
      error?.message || (await parseStripeInvokeError(error)) || 'Stripe Connect unavailable';
    stripeError('Connect link failed', message);
    return { success: false, error: message };
  }
}

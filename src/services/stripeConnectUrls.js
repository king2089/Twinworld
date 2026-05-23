import * as Linking from 'expo-linking';

export const STRIPE_WEB_BASE = 'https://twinmobile.tech';
export const STRIPE_RETURN_WEB = `${STRIPE_WEB_BASE}/stripe/return`;
export const STRIPE_REAUTH_WEB = `${STRIPE_WEB_BASE}/stripe/reauth`;
export const STRIPE_RETURN_APP = 'twinworld://stripe/return';

function isHttpUrl(url) {
  return typeof url === 'string' && /^https?:\/\//i.test(url);
}

/**
 * Stripe Account Links require HTTPS return/refresh URLs.
 */
export function getStripeConnectWebUrls(overrides = {}) {
  const return_url = isHttpUrl(overrides.return_url)
    ? overrides.return_url
    : STRIPE_RETURN_WEB;
  const refresh_url = isHttpUrl(overrides.refresh_url)
    ? overrides.refresh_url
    : STRIPE_REAUTH_WEB;

  return {
    return_url,
    refresh_url,
    redirectUrl: return_url,
    appDeepLink: Linking.createURL('stripe/return'),
  };
}

export function isStripeConnectCallbackUrl(url) {
  if (!url) return false;
  const lower = String(url).toLowerCase();
  return lower.includes('stripe/return') || lower.includes('stripe/reauth');
}

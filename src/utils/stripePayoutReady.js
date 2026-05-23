/**
 * When Stripe Connect onboarding form is submitted, cash-out can proceed even if
 * payouts_enabled is still false while Stripe finishes verification.
 */
export function isStripeCashOutReady(profile) {
  if (!profile?.stripe_connect_id) return false;
  return Boolean(profile.payouts_enabled) || Boolean(profile.stripe_details_submitted);
}

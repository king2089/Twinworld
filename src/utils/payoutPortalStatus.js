import { isStripeCashOutReady } from './stripePayoutReady';

/**
 * Stripe Connect payout portal states (Option A — not a bank; payouts via Stripe).
 */
export function getPayoutPortalStatus(profile) {
  const hasConnect = Boolean(profile?.stripe_connect_id);
  const payoutsEnabled = Boolean(profile?.payouts_enabled);
  const detailsSubmitted = Boolean(profile?.stripe_details_submitted);
  const cashOutReady = isStripeCashOutReady(profile);

  if (!hasConnect) {
    return {
      status: 'setup',
      label: 'SETUP',
      badgeColor: '#FFD700',
      titleKey: 'payout_portal_title',
      headlineKey: 'payout_portal_setup_headline',
      bodyKey: 'payout_portal_setup_body',
      ctaKey: 'connect_stripe_payouts',
      icon: 'link-variant',
    };
  }

  if (!cashOutReady) {
    return {
      status: 'pending',
      label: 'PENDING',
      badgeColor: '#FF9F0A',
      titleKey: 'payout_portal_title',
      headlineKey: 'payout_portal_pending_headline',
      bodyKey: 'payout_portal_pending_body',
      ctaKey: 'complete_stripe_setup',
      icon: 'clock-outline',
      canCashOut: false,
    };
  }

  if (!payoutsEnabled && detailsSubmitted) {
    return {
      status: 'ready',
      label: 'CASH OUT OK',
      badgeColor: '#34C759',
      titleKey: 'payout_portal_title',
      headlineKey: 'payout_portal_verifying_headline',
      bodyKey: 'payout_portal_verifying_body',
      ctaKey: 'cash_out_earnings',
      icon: 'check-decagram',
      canCashOut: true,
    };
  }

  return {
    status: 'ready',
    label: 'PAYOUT READY',
    badgeColor: '#34C759',
    titleKey: 'payout_portal_title',
    headlineKey: 'payout_portal_ready_headline',
    bodyKey: 'payout_portal_ready_body',
    ctaKey: 'cash_out_earnings',
    icon: 'check-decagram',
    canCashOut: true,
  };
}

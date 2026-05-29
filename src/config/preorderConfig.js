/**
 * Pre-order scope lock — public release Oct 25, 2026.
 * Flip flags to true via OTA after launch; beta testers preview via sentient_ui_beta.
 */

export const PREORDER_RELEASE_DATE = '2026-10-25';

export const PREORDER_STORE_LABEL = 'Expected Oct 25, 2026';

/** Semver submitted to App Store / Play pre-order binary. */
export const PREORDER_APP_VERSION = '2.9.9';

export const PREORDER_SCOPE = {
  version: PREORDER_APP_VERSION,
  codename: 'TWIN_ENGINE_5_0_GLOW',
  /** Shipped in pre-order binary (App Review safe) */
  publicFeatures: [
    'twin engine 5.0 — GFX hub, Glow 5.0 phosphor, settings that persist',
    'Twin Map v1 — claim blocks, crew logos, public/private crews',
    'Game Hub v2.0.9 — tournaments, forge, gifting',
    'Unified Wallet + Stripe Connect payouts',
    'Command Center hub + creator/artist/blogger modes',
    'Virtual debit card (DEMO — not a real issuer)',
  ],
  /** Gated until launch OTA or sentient_ui_beta */
  postLaunchFeatures: [
    'Crew territory wars + TC boosts',
    'Artist live battles in map arenas',
    'Map pay events + instant territory settlement',
    'Territory earnings dashboard breakdown',
    'Cloud Gaming + Staking hub tiles',
  ],
};

/**
 * false = hidden from general users during pre-order.
 * true  = live for everyone (flip after Oct 25 launch OTA).
 */
export const PREORDER_FEATURE_FLAGS = {
  map_war: false,
  artist_battles: false,
  map_pay_events: false,
  territory_earnings_dashboard: false,
  /** Home Live tab, join dimension, Camera LIVE mode */
  live_broadcast: false,
};

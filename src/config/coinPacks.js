/**
 * Twin Coin packs + recharge helpers.
 * Viewer estimates for boosts use REACH_PER_TC (see visibilityBoostConfig).
 */

/** Estimated feed impressions per 1 TC on a visibility boost (before tier multiplier). */
export const REACH_PER_TC = 100;

/**
 * Twin Coin packages — $0.99 through $99.
 * `bonusMultiplier: 2` packs grant double the base coins for that price tier.
 */
export const COIN_PACKS = [
  {
    id: 'pack_99c',
    coins: 100,
    baseCoins: 100,
    price: '0.99',
    priceCents: 99,
    popular: false,
    icon: 'molecule',
    bonusMultiplier: 1,
    tag: null,
  },
  {
    id: 'pack_499',
    coins: 500,
    baseCoins: 500,
    price: '4.99',
    priceCents: 499,
    popular: true,
    icon: 'atom',
    bonusMultiplier: 1,
    tag: null,
  },
  {
    id: 'pack_10',
    coins: 1000,
    baseCoins: 1000,
    price: '10.00',
    priceCents: 1000,
    popular: false,
    icon: 'pulse',
    bonusMultiplier: 1,
    tag: null,
  },
  {
    id: 'pack_20',
    coins: 2000,
    baseCoins: 2000,
    price: '20.00',
    priceCents: 2000,
    popular: false,
    icon: 'flash',
    bonusMultiplier: 1,
    tag: null,
  },
  {
    id: 'pack_50',
    coins: 10000,
    baseCoins: 5000,
    price: '49.99',
    priceCents: 4999,
    popular: false,
    icon: 'lightning-bolt',
    bonusMultiplier: 2,
    tag: '2X COINS',
  },
  {
    id: 'pack_99',
    coins: 20000,
    baseCoins: 10000,
    price: '99.00',
    priceCents: 9900,
    popular: false,
    icon: 'crown',
    bonusMultiplier: 2,
    tag: '2X COINS',
    bestValue: true,
  },
];

export const GIFT_TIERS = [
  { id: 'pulse', name: 'Neural Pulse', price: 10, icon: 'flash', color: '#00CCFF' },
  { id: 'flash', name: 'Vibe Flash', price: 50, icon: 'star-four-points', color: '#FF3399' },
  { id: 'supernova', name: 'Supernova', price: 100, icon: 'sunny', color: '#FFD700' },
];

export const FEED_GIFTS = [
  { id: 'rose', name: 'Aura Rose', price: 10, icon: 'flower-tulip-outline', color: '#FF3399' },
  { id: 'heart', name: 'Pulse Heart', price: 25, icon: 'heart-pulse', color: '#FF4444' },
  { id: 'fire', name: 'Vibe Fire', price: 50, icon: 'fire-circle', color: '#FFCC00' },
  { id: 'diamond', name: 'Quantum Diamond', price: 100, icon: 'diamond-stone', color: '#00CCFF' },
  { id: 'rocket', name: 'Neural Rocket', price: 250, icon: 'rocket-launch-outline', color: '#7B2FFF' },
];

/** Label for Alert / quick recharge rows */
export function getPackRechargeLabel(pack) {
  const bonus = pack.bonusMultiplier > 1 ? ` · ${pack.tag || '2X'}` : '';
  return `${pack.coins.toLocaleString()} TC — $${pack.price}${bonus}`;
}

/** Suggested pack when user needs at least `minCoins` TC */
export function suggestCoinPack(minCoins) {
  return COIN_PACKS.find((p) => p.coins >= minCoins) || COIN_PACKS[COIN_PACKS.length - 1];
}

/** Build Alert.alert button list for inline recharge (all packs + cancel) */
export function buildRechargeAlertButtons(attemptRecharge, { onViewStore } = {}) {
  const buttons = COIN_PACKS.map((pack) => ({
    text: getPackRechargeLabel(pack),
    onPress: () => attemptRecharge(pack),
  }));
  if (onViewStore) {
    buttons.push({ text: 'Coin Store', onPress: onViewStore });
  }
  buttons.push({ text: 'Cancel', style: 'cancel' });
  return buttons;
}

/** How many estimated feed impressions you could buy with this pack's TC at a given boost tier */
export function estimateBoostReachFromPack(pack, feedMultiplier = 1.5) {
  const raw = Math.round(pack.coins * REACH_PER_TC * feedMultiplier);
  if (raw >= 1_000_000) return `${(raw / 1_000_000).toFixed(1)}M`;
  if (raw >= 1000) return `${Math.round(raw / 1000)}K`;
  return String(raw);
}

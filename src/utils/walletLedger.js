/** Normalize rows from `transactions` and `wallet_transactions` into one feed shape. */

export function normalizeTransactionRow(row) {
  let type = (row.type || 'DEPOSIT').toUpperCase();
  const description = row.description || '';
  if (type === 'REWARD' && /swap/i.test(description)) {
    type = 'SWAP';
  }
  const isInstantPayClaim = /instant pay/i.test(description);

  return {
    id: row.id,
    source: 'transactions',
    type: isInstantPayClaim ? 'INSTANT_PAY' : type,
    amount: Number(row.amount) || 0,
    description: description || type,
    created_at: row.created_at,
    isUSD:
      isInstantPayClaim ||
      ['revenue', 'story_ai_revenue', 'WITHDRAWAL', 'SWAP'].includes(type) ||
      row.currency === 'USD',
    isInstantPayClaim,
    status: row.status,
  };
}

export function normalizeWalletTransactionRow(row) {
  const amount = Number(row.amount) || 0;
  const rawType = (row.type || 'payout').toLowerCase();
  let type = 'DEPOSIT';
  if (rawType === 'gift') type = amount >= 0 ? 'REWARD' : 'SPEND';
  else if (rawType === 'payout') type = 'WITHDRAWAL';
  else if (rawType === 'recharge') type = 'DEPOSIT';
  else if (rawType === 'referral') type = 'REWARD';
  else type = rawType.toUpperCase();

  const description =
    row.description ||
    row.metadata?.description ||
    row.metadata?.gift_name ||
    (rawType === 'gift' ? 'Neural gift transmission' : rawType);

  if (row.metadata?.ledger_kind === 'tc_swap' || /tc swap/i.test(description)) {
    type = 'SWAP';
  }

  const isInstantPayClaim =
    row.metadata?.ledger_kind === 'instant_pay_claim' ||
    /instant pay/i.test(String(description));

  if (isInstantPayClaim) {
    const credit = Math.abs(amount);
    return {
      id: `wt_${row.id}`,
      source: 'wallet_transactions',
      type: 'INSTANT_PAY',
      amount: credit,
      signedAmount: credit,
      description: description || 'Instant Pay claim',
      created_at: row.created_at,
      isUSD: true,
      isInstantPayClaim: true,
      status: row.status || 'completed',
    };
  }

  return {
    id: `wt_${row.id}`,
    source: 'wallet_transactions',
    type,
    amount: Math.abs(amount),
    signedAmount: amount,
    description,
    created_at: row.created_at,
    isUSD: rawType === 'payout' || row.metadata?.currency === 'USD',
    isInstantPayClaim: false,
    status: row.status || 'completed',
  };
}

export function isInstantPayLedgerItem(item) {
  if (!item) return false;
  if (item.isInstantPayClaim) return true;
  if (item.type === 'INSTANT_PAY') return true;
  const desc = String(item.description || '').toLowerCase();
  return desc.includes('instant pay');
}

export function isArtistLedgerItem(item) {
  if (!item) return false;
  if (item.type === 'ARTIST_STREAM' || item.type === 'ARTIST_CLAIM') return true;
  const desc = String(item.description || '').toLowerCase();
  return desc.includes('artist stream') || desc.includes('twin music') || desc.includes('artist claim');
}

export function normalizeArtistAccrualRow(row) {
  const source = row.source || 'stream';
  const labels = {
    stream: 'Twin Music stream',
    shorts_sound: 'Shorts sound use',
    live_gift: 'Live radio gift',
  };
  return {
    id: `artist_accrual_${row.id}`,
    source: 'artist_stream_accruals',
    type: 'ARTIST_STREAM',
    amount: parseFloat(row.net_tc) || 0,
    signedAmount: parseFloat(row.net_tc) || 0,
    description: labels[source] || 'Artist program',
    created_at: row.created_at,
    isUSD: false,
    status: 'completed',
  };
}

export function normalizePayoutRow(row) {
  return {
    id: `payout_${row.id}`,
    source: 'creator_payouts',
    type: 'WITHDRAWAL',
    amount: Number(row.amount) || 0,
    description: row.description || 'Direct payout to linked destination',
    created_at: row.created_at,
    isUSD: true,
    status: row.status,
  };
}

export function mergeLedgerFeed({ transactions = [], walletTransactions = [], payouts = [] }) {
  const seen = new Set();
  const items = [];

  const push = (item) => {
    if (!item?.id || seen.has(item.id)) return;
    seen.add(item.id);
    items.push(item);
  };

  transactions.forEach((row) => push(normalizeTransactionRow(row)));
  walletTransactions.forEach((row) => push(normalizeWalletTransactionRow(row)));
  payouts.forEach((row) => push(normalizePayoutRow(row)));

  return items.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
}

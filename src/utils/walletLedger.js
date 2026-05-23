/** Normalize rows from `transactions` and `wallet_transactions` into one feed shape. */

export function normalizeTransactionRow(row) {
  let type = (row.type || 'DEPOSIT').toUpperCase();
  const description = row.description || '';
  if (type === 'REWARD' && /swap/i.test(description)) {
    type = 'SWAP';
  }
  return {
    id: row.id,
    source: 'transactions',
    type,
    amount: Number(row.amount) || 0,
    description: description || type,
    created_at: row.created_at,
    isUSD: ['revenue', 'story_ai_revenue', 'WITHDRAWAL', 'SWAP'].includes(type) || row.currency === 'USD',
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

  return {
    id: `wt_${row.id}`,
    source: 'wallet_transactions',
    type,
    amount: Math.abs(amount),
    signedAmount: amount,
    description,
    created_at: row.created_at,
    isUSD: rawType === 'payout' || row.metadata?.currency === 'USD',
    status: row.status || 'completed',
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

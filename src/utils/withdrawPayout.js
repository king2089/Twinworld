export const INSTANT_PAY_FEE_USD = 1;
export const OWNER_INSTANT_PAY_FREE_USER_ID = '6c845bf5-cccf-4f3e-a155-8b8c60cab073';

export const PAYOUT_METHODS = {
  STANDARD: 'standard',
  INSTANT: 'instant',
};

export function isInstantPayFree(userId) {
  return userId === OWNER_INSTANT_PAY_FREE_USER_ID;
}

export function getInstantPayFee(userId) {
  return isInstantPayFree(userId) ? 0 : INSTANT_PAY_FEE_USD;
}

/**
 * @param {number} payoutAmount - USD sent to the user's bank
 * @param {'standard'|'instant'} method
 * @param {string} userId
 */
export function calculateWithdrawTotals(payoutAmount, method, userId) {
  const amount = Math.max(0, Number(payoutAmount) || 0);
  const fee =
    method === PAYOUT_METHODS.INSTANT ? getInstantPayFee(userId) : 0;
  const totalDebit = amount + fee;

  return {
    payoutAmount: amount,
    fee,
    totalDebit,
    method,
    feeWaived: fee === 0 && method === PAYOUT_METHODS.INSTANT,
    netLabel:
      method === PAYOUT_METHODS.INSTANT
        ? fee > 0
          ? `Instant pay: $${amount.toFixed(2)} to bank · $${fee.toFixed(2)} fee`
          : `Instant pay: $${amount.toFixed(2)} to bank · fee waived`
        : `Direct to bank: $${amount.toFixed(2)} (standard transfer)`,
  };
}

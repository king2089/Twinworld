-- Stripe payout ledger: wallet status constraint + reversal helper only.
-- withdraw_blogger_earnings boolean overloads: 20260521000008_repair_withdraw_blogger_earnings.sql

ALTER TABLE public.wallet_transactions
  DROP CONSTRAINT IF EXISTS wallet_transactions_status_check;

ALTER TABLE public.wallet_transactions
  ADD CONSTRAINT wallet_transactions_status_check
  CHECK (status IN ('pending', 'processing', 'completed', 'failed'));

CREATE OR REPLACE FUNCTION public.reverse_blogger_withdrawal(
    p_user_id uuid,
    p_total_debit decimal(12,4),
    p_stripe_payout_id text DEFAULT NULL
)
RETURNS boolean AS $$
BEGIN
    UPDATE public.blogger_stats
    SET current_balance = current_balance + p_total_debit,
        updated_at = NOW()
    WHERE user_id = p_user_id;

    IF p_stripe_payout_id IS NOT NULL THEN
        UPDATE public.wallet_transactions
        SET status = 'failed',
            metadata = metadata || jsonb_build_object(
                'reversed_at', NOW(),
                'failure_reason', 'stripe_payout_failed'
            )
        WHERE user_id = p_user_id
          AND metadata->>'stripe_payout_id' = p_stripe_payout_id;
    END IF;

    RETURN true;
EXCEPTION
    WHEN OTHERS THEN
        RETURN false;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION public.reverse_blogger_withdrawal(uuid, decimal, text) TO service_role;

NOTIFY pgrst, 'reload schema';

-- Withdrawal methods: standard (direct to bank) vs instant pay (+ optional fee)
CREATE OR REPLACE FUNCTION public.withdraw_blogger_earnings(
    p_user_id uuid,
    p_amount decimal(12,4),
    p_payout_method text DEFAULT 'standard',
    p_fee decimal(12,4) DEFAULT 0
)
RETURNS boolean AS $$
DECLARE
    v_current_balance decimal(12,4);
    v_total_debit decimal(12,4);
    v_method text;
    v_status text;
    v_description text;
BEGIN
    v_method := lower(coalesce(p_payout_method, 'standard'));
    IF v_method NOT IN ('standard', 'instant') THEN
        v_method := 'standard';
    END IF;

    v_total_debit := p_amount + greatest(coalesce(p_fee, 0), 0);

    SELECT current_balance INTO v_current_balance
    FROM public.blogger_stats
    WHERE user_id = p_user_id
    FOR UPDATE;

    IF v_current_balance IS NULL OR v_current_balance < v_total_debit THEN
        RAISE EXCEPTION 'Insufficient settled balance for withdrawal';
    END IF;

    UPDATE public.blogger_stats
    SET current_balance = current_balance - v_total_debit,
        updated_at = NOW()
    WHERE user_id = p_user_id;

    IF v_method = 'instant' THEN
        v_status := 'completed';
        v_description := 'Instant Pay cashout to linked bank';
    ELSE
        v_status := 'pending';
        v_description := 'Direct bank transfer (standard payout)';
    END IF;

    INSERT INTO public.wallet_transactions (user_id, type, amount, status, metadata, created_at)
    VALUES (
        p_user_id,
        'payout',
        -v_total_debit,
        v_status,
        jsonb_build_object(
            'description', v_description,
            'payout_method', v_method,
            'payout_amount', p_amount,
            'instant_pay_fee', coalesce(p_fee, 0),
            'currency', 'USD'
        ),
        NOW()
    );

    RETURN true;
EXCEPTION
    WHEN OTHERS THEN
        RETURN false;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION public.withdraw_blogger_earnings(uuid, decimal, text, decimal) TO authenticated;
GRANT EXECUTE ON FUNCTION public.withdraw_blogger_earnings(uuid, decimal, text, decimal) TO anon;

NOTIFY pgrst, 'reload schema';

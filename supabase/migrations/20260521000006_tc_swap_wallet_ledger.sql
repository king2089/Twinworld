-- TC swap credits settled USD wallet (blogger_stats) + wallet_transactions ledger

CREATE OR REPLACE FUNCTION public.execute_tc_swap(
    p_user_id uuid,
    p_tc_amount integer,
    p_usd_amount decimal
)
RETURNS boolean AS $$
DECLARE
    v_current_coins bigint;
BEGIN
    IF p_tc_amount IS NULL OR p_tc_amount < 1 THEN
        RAISE EXCEPTION 'Invalid TC amount';
    END IF;

    IF p_usd_amount IS NULL OR p_usd_amount <= 0 THEN
        RAISE EXCEPTION 'Invalid USD amount';
    END IF;

    SELECT coins INTO v_current_coins
    FROM public.profiles
    WHERE id = p_user_id
    FOR UPDATE;

    IF v_current_coins IS NULL OR v_current_coins < p_tc_amount THEN
        RAISE EXCEPTION 'Insufficient Twin Coins for conversion';
    END IF;

    UPDATE public.profiles
    SET coins = coins - p_tc_amount,
        earnings = COALESCE(earnings, 0) + p_usd_amount,
        updated_at = NOW()
    WHERE id = p_user_id;

    INSERT INTO public.blogger_stats (user_id, current_balance, updated_at)
    VALUES (p_user_id, p_usd_amount, NOW())
    ON CONFLICT (user_id) DO UPDATE SET
        current_balance = public.blogger_stats.current_balance + EXCLUDED.current_balance,
        updated_at = NOW();

    INSERT INTO public.transactions (user_id, type, amount, description, status, created_at)
    VALUES (
        p_user_id,
        'SPEND',
        -p_tc_amount,
        'Swap: ' || p_tc_amount || ' TC -> $' || trim(to_char(p_usd_amount, '999990.00')) || ' USD',
        'COMPLETED',
        NOW()
    );

    INSERT INTO public.transactions (user_id, type, amount, description, status, created_at)
    VALUES (
        p_user_id,
        'SWAP',
        p_usd_amount,
        'Swap credit: ' || p_tc_amount || ' TC added to wallet earnings',
        'COMPLETED',
        NOW()
    );

    INSERT INTO public.wallet_transactions (user_id, type, amount, status, metadata, created_at)
    VALUES (
        p_user_id,
        'recharge',
        p_usd_amount,
        'completed',
        jsonb_build_object(
            'description', 'TC swap credited to wallet',
            'ledger_kind', 'tc_swap',
            'tc_amount', p_tc_amount,
            'usd_amount', p_usd_amount,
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

NOTIFY pgrst, 'reload schema';

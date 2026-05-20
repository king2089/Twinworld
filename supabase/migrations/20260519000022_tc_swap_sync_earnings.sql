-- Re-declare execute_tc_swap to update profiles.earnings as well
CREATE OR REPLACE FUNCTION public.execute_tc_swap(
    p_user_id uuid,
    p_tc_amount integer,
    p_usd_amount decimal
)
RETURNS boolean AS $$
DECLARE
    v_current_coins bigint;
BEGIN
    -- Lock and check profile coins
    SELECT coins INTO v_current_coins
    FROM public.profiles
    WHERE id = p_user_id
    FOR UPDATE;

    IF v_current_coins IS NULL OR v_current_coins < p_tc_amount THEN
        RAISE EXCEPTION 'Insufficient Twin Coins for conversion';
    END IF;

    -- Deduct coins from profiles
    UPDATE public.profiles
    SET coins = coins - p_tc_amount,
        updated_at = NOW()
    WHERE id = p_user_id;

    -- Increment blogger stats balance (USD/USDC)
    INSERT INTO public.blogger_stats (user_id, current_balance, updated_at)
    VALUES (p_user_id, p_usd_amount, NOW())
    ON CONFLICT (user_id) DO UPDATE SET
        current_balance = public.blogger_stats.current_balance + EXCLUDED.current_balance,
        updated_at = NOW();

    -- Increment profile earnings (USD/USDC)
    UPDATE public.profiles
    SET earnings = COALESCE(earnings, 0) + p_usd_amount,
        updated_at = NOW()
    WHERE id = p_user_id;

    -- Log coins spend in public.transactions
    INSERT INTO public.transactions (user_id, type, amount, description, status, created_at)
    VALUES (
        p_user_id,
        'SPEND',
        -p_tc_amount,
        'Swap: ' || p_tc_amount || ' TC -> ' || trim(to_char(p_usd_amount, '999990.00')) || ' USD',
        'COMPLETED',
        NOW()
    );

    -- Log USD reward in public.transactions
    INSERT INTO public.transactions (user_id, type, amount, description, status, created_at)
    VALUES (
        p_user_id,
        'REWARD',
        p_usd_amount,
        'Swap Credit: Manifested ' || p_tc_amount || ' TC conversion',
        'COMPLETED',
        NOW()
    );

    RETURN true;
EXCEPTION
    WHEN OTHERS THEN
        RETURN false;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

NOTIFY pgrst, 'reload schema';

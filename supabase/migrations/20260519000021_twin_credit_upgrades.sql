-- 1. MODIFY TRANSACTIONS CHECK CONSTRAINT
ALTER TABLE public.transactions DROP CONSTRAINT IF EXISTS transactions_type_check;
ALTER TABLE public.transactions ADD CONSTRAINT transactions_type_check CHECK (
    type = ANY (ARRAY[
        'HEART_REWARD'::text, 
        'STORY_BONUS'::text, 
        'VIRAL_PULSE'::text, 
        'AD_SHARE'::text, 
        'WITHDRAWAL'::text, 
        'CONTENT_POST'::text, 
        'LIVE_TIP'::text, 
        'REWARD'::text, 
        'STAKING'::text, 
        'STAKING_REWARD'::text,
        'SPEND'::text,
        'PURCHASE'::text,
        'SWAP'::text,
        'BOOST'::text
    ])
);

-- 2. CREATE SECURE TWIN CREDIT SWAP RPC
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

-- 3. CREATE SECURE TWIN CREDIT WITHDRAWAL RPC
CREATE OR REPLACE FUNCTION public.execute_tc_withdrawal(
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
        RAISE EXCEPTION 'Insufficient Twin Coins for withdrawal';
    END IF;

    -- Deduct coins from profiles
    UPDATE public.profiles
    SET coins = coins - p_tc_amount,
        updated_at = NOW()
    WHERE id = p_user_id;

    -- Log coin spend in public.transactions
    INSERT INTO public.transactions (user_id, type, amount, description, status, created_at)
    VALUES (
        p_user_id,
        'WITHDRAWAL',
        -p_tc_amount,
        'Dimensional Withdrawal: ' || p_tc_amount || ' TC to USD',
        'COMPLETED',
        NOW()
    );

    -- Log in public.wallet_transactions (to be picked up by clover/stripe payout system)
    INSERT INTO public.wallet_transactions (user_id, type, amount, status, metadata, created_at)
    VALUES (
        p_user_id,
        'payout',
        -p_usd_amount,
        'completed',
        jsonb_build_object('description', 'Instant Clover settled TwinCredit withdrawal payout'),
        NOW()
    );

    RETURN true;
EXCEPTION
    WHEN OTHERS THEN
        RETURN false;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 4. CREATE SECURE TWIN CREDIT BOOST RPC
CREATE OR REPLACE FUNCTION public.execute_tc_boost(
    p_user_id uuid,
    p_tc_amount integer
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
        RAISE EXCEPTION 'Insufficient Twin Coins for boost activation';
    END IF;

    -- Deduct coins from profiles
    UPDATE public.profiles
    SET coins = coins - p_tc_amount,
        updated_at = NOW()
    WHERE id = p_user_id;

    -- Log boost activation in public.transactions
    INSERT INTO public.transactions (user_id, type, amount, description, status, created_at)
    VALUES (
        p_user_id,
        'BOOST',
        -p_tc_amount,
        'Amplify Neural Velocity Boost',
        'COMPLETED',
        NOW()
    );

    RETURN true;
EXCEPTION
    WHEN OTHERS THEN
        RETURN false;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant execution permissions
GRANT EXECUTE ON FUNCTION public.execute_tc_swap(uuid, integer, decimal) TO authenticated;
GRANT EXECUTE ON FUNCTION public.execute_tc_swap(uuid, integer, decimal) TO anon;

GRANT EXECUTE ON FUNCTION public.execute_tc_withdrawal(uuid, integer, decimal) TO authenticated;
GRANT EXECUTE ON FUNCTION public.execute_tc_withdrawal(uuid, integer, decimal) TO anon;

GRANT EXECUTE ON FUNCTION public.execute_tc_boost(uuid, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.execute_tc_boost(uuid, integer) TO anon;

NOTIFY pgrst, 'reload schema';

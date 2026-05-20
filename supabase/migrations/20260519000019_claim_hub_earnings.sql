-- 1. REPAIR WITHDRAW BLOGGER EARNINGS RPC
CREATE OR REPLACE FUNCTION public.withdraw_blogger_earnings(
    p_user_id uuid,
    p_amount decimal
)
RETURNS boolean AS $$
DECLARE
    v_current_balance decimal;
BEGIN
    -- Lock stats row and fetch balance
    SELECT current_balance INTO v_current_balance
    FROM public.blogger_stats
    WHERE user_id = p_user_id
    FOR UPDATE;

    -- Validate threshold and balance
    IF v_current_balance IS NULL OR v_current_balance < p_amount THEN
        RAISE EXCEPTION 'Insufficient settled balance for withdrawal';
    END IF;

    -- Decrement current balance in blogger_stats
    UPDATE public.blogger_stats
    SET current_balance = current_balance - p_amount,
        updated_at = NOW()
    WHERE user_id = p_user_id;

    -- Decrement earnings in profiles to stay in sync
    UPDATE public.profiles
    SET earnings = GREATEST(0, COALESCE(earnings, 0) - p_amount),
        updated_at = NOW()
    WHERE id = p_user_id;

    -- Log transaction in public.wallet_transactions (Aligned with check constraints)
    INSERT INTO public.wallet_transactions (user_id, type, amount, status, metadata, created_at)
    VALUES (
        p_user_id,
        'payout',
        -p_amount,
        'completed',
        jsonb_build_object('description', 'Instant Clover settled blogger cashout payout transfer'),
        NOW()
    );

    -- Log transaction in public.transactions (Aligned with uppercase check constraints)
    INSERT INTO public.transactions (user_id, type, amount, description, status, created_at)
    VALUES (
        p_user_id,
        'WITHDRAWAL',
        -p_amount,
        'Instant Clover settled blogger cashout payout transfer',
        'COMPLETED',
        NOW()
    );

    RETURN true;
EXCEPTION
    WHEN OTHERS THEN
        RETURN false;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 2. REPAIR WITHDRAW GAMER EARNINGS RPC
CREATE OR REPLACE FUNCTION public.withdraw_gamer_earnings(
    p_user_id uuid,
    p_amount decimal
)
RETURNS boolean AS $$
DECLARE
    v_current_balance decimal;
BEGIN
    -- Lock stats row and fetch balance
    SELECT current_balance INTO v_current_balance
    FROM public.gamer_stats
    WHERE user_id = p_user_id
    FOR UPDATE;

    -- Validate threshold and balance
    IF v_current_balance IS NULL OR v_current_balance < p_amount THEN
        RAISE EXCEPTION 'Insufficient settled balance for withdrawal';
    END IF;

    -- Decrement current balance in gamer_stats
    UPDATE public.gamer_stats
    SET current_balance = current_balance - p_amount,
        updated_at = NOW()
    WHERE user_id = p_user_id;

    -- Decrement earnings in profiles to stay in sync
    UPDATE public.profiles
    SET earnings = GREATEST(0, COALESCE(earnings, 0) - p_amount),
        updated_at = NOW()
    WHERE id = p_user_id;

    -- Log transaction in public.wallet_transactions (Aligned with check constraints)
    INSERT INTO public.wallet_transactions (user_id, type, amount, status, metadata, created_at)
    VALUES (
        p_user_id,
        'payout',
        -p_amount,
        'completed',
        jsonb_build_object('description', 'Instant Clover settled gamer cashout payout transfer'),
        NOW()
    );

    -- Log transaction in public.transactions (Aligned with uppercase check constraints)
    INSERT INTO public.transactions (user_id, type, amount, description, status, created_at)
    VALUES (
        p_user_id,
        'WITHDRAWAL',
        -p_amount,
        'Instant Clover settled gamer cashout payout transfer',
        'COMPLETED',
        NOW()
    );

    RETURN true;
EXCEPTION
    WHEN OTHERS THEN
        RETURN false;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 3. CREATE CLAIM HUB EARNINGS RPC
CREATE OR REPLACE FUNCTION public.claim_hub_earnings(p_user_id uuid)
RETURNS boolean AS $$
DECLARE
    v_hub_balance decimal;
    v_blogger_balance decimal;
BEGIN
    -- Lock and get gamer balance
    SELECT current_balance INTO v_hub_balance
    FROM public.gamer_stats
    WHERE user_id = p_user_id
    FOR UPDATE;

    IF v_hub_balance IS NULL OR v_hub_balance <= 0 THEN
        RAISE EXCEPTION 'No Hub earnings available to claim';
    END IF;

    -- Reset gamer balance
    UPDATE public.gamer_stats
    SET current_balance = 0,
        updated_at = NOW()
    WHERE user_id = p_user_id;

    -- Increment blogger balance
    INSERT INTO public.blogger_stats (user_id, current_balance, updated_at)
    VALUES (p_user_id, v_hub_balance, NOW())
    ON CONFLICT (user_id) DO UPDATE SET
        current_balance = public.blogger_stats.current_balance + EXCLUDED.current_balance,
        updated_at = NOW();

    -- Update profile earnings
    UPDATE public.profiles
    SET earnings = COALESCE(earnings, 0) + v_hub_balance,
        updated_at = NOW()
    WHERE id = p_user_id;

    -- Log in public.wallet_transactions
    INSERT INTO public.wallet_transactions (user_id, type, amount, status, metadata, created_at)
    VALUES (
        p_user_id,
        'gift',
        v_hub_balance,
        'completed',
        jsonb_build_object('description', 'Instant Pay: Claimed THE HUB 5% Share & Tips'),
        NOW()
    );

    -- Log in public.transactions
    INSERT INTO public.transactions (user_id, type, amount, description, status, created_at)
    VALUES (
        p_user_id,
        'REWARD',
        v_hub_balance,
        'Instant Pay: Claimed THE HUB 5% Share & Tips',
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
GRANT EXECUTE ON FUNCTION public.withdraw_blogger_earnings(uuid, decimal) TO authenticated;
GRANT EXECUTE ON FUNCTION public.withdraw_blogger_earnings(uuid, decimal) TO anon;

GRANT EXECUTE ON FUNCTION public.withdraw_gamer_earnings(uuid, decimal) TO authenticated;
GRANT EXECUTE ON FUNCTION public.withdraw_gamer_earnings(uuid, decimal) TO anon;

GRANT EXECUTE ON FUNCTION public.claim_hub_earnings(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.claim_hub_earnings(uuid) TO anon;

NOTIFY pgrst, 'reload schema';

-- Create secure transaction procedure to withdraw settled blogger earnings
CREATE OR REPLACE FUNCTION public.withdraw_blogger_earnings(
    p_user_id uuid,
    p_amount decimal(12,4)
)
RETURNS boolean AS $$
DECLARE
    v_current_balance decimal(12,4);
BEGIN
    -- 1. Lock stats row and fetch current balance
    SELECT current_balance INTO v_current_balance
    FROM public.blogger_stats
    WHERE user_id = p_user_id
    FOR UPDATE;

    -- 2. Validate threshold and balance
    IF v_current_balance IS NULL OR v_current_balance < p_amount THEN
        RAISE EXCEPTION 'Insufficient settled balance for withdrawal';
    END IF;

    -- 3. Decrement current balance
    UPDATE public.blogger_stats
    SET current_balance = current_balance - p_amount,
        updated_at = NOW()
    WHERE user_id = p_user_id;

    -- 4. Log withdrawal transaction record using valid constraints
    INSERT INTO public.wallet_transactions (user_id, type, amount, status, metadata, created_at)
    VALUES (
        p_user_id,
        'payout',
        -p_amount,
        'completed',
        jsonb_build_object('description', 'Instant Clover settled blogger cashout payout transfer'),
        NOW()
    );

    RETURN true;
EXCEPTION
    WHEN OTHERS THEN
        RETURN false;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant permissions to public/authenticated roles
GRANT EXECUTE ON FUNCTION public.withdraw_blogger_earnings(uuid, decimal) TO authenticated;
GRANT EXECUTE ON FUNCTION public.withdraw_blogger_earnings(uuid, decimal) TO anon;


-- ALSO REPAIR GAMER EARNINGS PAYOUT RPC
CREATE OR REPLACE FUNCTION public.withdraw_gamer_earnings(
    p_user_id uuid,
    p_amount decimal(12,4)
)
RETURNS boolean AS $$
DECLARE
    v_current_balance decimal(12,4);
BEGIN
    -- 1. Lock stats row and fetch current balance
    SELECT current_balance INTO v_current_balance
    FROM public.gamer_stats
    WHERE user_id = p_user_id
    FOR UPDATE;

    -- 2. Validate threshold and balance
    IF v_current_balance IS NULL OR v_current_balance < p_amount THEN
        RAISE EXCEPTION 'Insufficient settled balance for withdrawal';
    END IF;

    -- 3. Decrement current balance
    UPDATE public.gamer_stats
    SET current_balance = current_balance - p_amount,
        updated_at = NOW()
    WHERE user_id = p_user_id;

    -- 4. Log withdrawal transaction record using valid constraints
    INSERT INTO public.wallet_transactions (user_id, type, amount, status, metadata, created_at)
    VALUES (
        p_user_id,
        'payout',
        -p_amount,
        'completed',
        jsonb_build_object('description', 'Instant Clover settled gamer cashout payout transfer'),
        NOW()
    );

    RETURN true;
EXCEPTION
    WHEN OTHERS THEN
        RETURN false;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant permissions to public/authenticated roles
GRANT EXECUTE ON FUNCTION public.withdraw_gamer_earnings(uuid, decimal) TO authenticated;
GRANT EXECUTE ON FUNCTION public.withdraw_gamer_earnings(uuid, decimal) TO anon;


-- Notify schema refresh
NOTIFY pgrst, 'reload schema';

-- Re-define claim_hub_earnings to use 'payout' type, avoiding recursive gift trigger
CREATE OR REPLACE FUNCTION public.claim_hub_earnings(p_user_id uuid)
RETURNS boolean AS $$
DECLARE
    v_hub_balance decimal;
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

    -- Log in public.wallet_transactions (Use 'payout' type to avoid trigger recursion)
    INSERT INTO public.wallet_transactions (user_id, type, amount, status, metadata, created_at)
    VALUES (
        p_user_id,
        'payout',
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

NOTIFY pgrst, 'reload schema';

-- Staking Infrastructure Hardening: Phase 4.1 "Wealth Resonance"
-- This migration ensures that staking is atomic, permissioned, and validated.

-- 1. Correct RLS for staked_assets
ALTER TABLE public.staked_assets ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view their own staked assets" ON public.staked_assets;
CREATE POLICY "Users can view their own staked assets"
ON public.staked_assets FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

-- 2. Create the Atomic Staking RPC
-- This function handles the balance check, deduction, and asset locking in one transaction.
CREATE OR REPLACE FUNCTION public.stake_coins(
    p_amount numeric,
    p_duration_days integer
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'auth', 'extensions', 'pg_temp'
AS $$
DECLARE
    v_uid uuid;
    v_wallet_balance numeric;
    v_apy numeric;
    v_unlock_date timestamptz;
    v_stake_id uuid;
BEGIN
    v_uid := auth.uid();
    IF v_uid IS NULL THEN
        RAISE EXCEPTION 'Not authenticated';
    END IF;

    IF p_amount <= 0 THEN
        RAISE EXCEPTION 'Staking amount must be positive';
    END IF;

    IF p_duration_days <= 0 THEN
        RAISE EXCEPTION 'Staking duration must be positive';
    END IF;

    -- A. Check Balance
    SELECT balance INTO v_wallet_balance
    FROM public.wallets
    WHERE user_id = v_uid
    FOR UPDATE; -- Lock the wallet row for the transaction

    IF v_wallet_balance IS NULL OR v_wallet_balance < p_amount THEN
        RAISE EXCEPTION 'Insufficient balance for staking';
    END IF;

    -- B. Calculate APY (Standard Neural Yield Tiers)
    v_apy := CASE 
        WHEN p_duration_days >= 90 THEN 0.25
        WHEN p_duration_days >= 30 THEN 0.12
        ELSE 0.05
    END;

    v_unlock_date := now() + (p_duration_days || ' days')::interval;

    -- C. Deduct from Wallet
    UPDATE public.wallets
    SET balance = balance - p_amount,
        updated_at = now()
    WHERE user_id = v_uid;

    -- D. Record Staked Asset
    INSERT INTO public.staked_assets (
        user_id,
        amount,
        duration_days,
        apy,
        unlocked_at,
        status
    ) VALUES (
        v_uid,
        p_amount,
        p_duration_days,
        v_apy,
        v_unlock_date,
        'locked'
    )
    RETURNING id INTO v_stake_id;

    -- E. Log Transaction
    INSERT INTO public.transactions (
        user_id,
        amount,
        type,
        reference_id,
        description,
        status
    ) VALUES (
        v_uid,
        p_amount,
        'STAKING',
        v_stake_id,
        'Locked ' || p_amount || ' coins for ' || p_duration_days || ' days',
        'COMPLETED'
    );

    RETURN json_build_object(
        'success', true,
        'stake_id', v_stake_id,
        'new_balance', v_wallet_balance - p_amount,
        'apy', v_apy,
        'unlock_date', v_unlock_date
    );
END;
$$;

-- 3. Grants
REVOKE ALL ON FUNCTION public.stake_coins(numeric, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.stake_coins(numeric, integer) TO authenticated;

NOTIFY pgrst, 'reload schema';

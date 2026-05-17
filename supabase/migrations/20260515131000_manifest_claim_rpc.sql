-- Staking Infrastructure Hardening: Claim Logic
-- This migration ensures that claiming staked assets is atomic and includes the resonance yield.

-- 1. Create the Atomic Claim RPC
CREATE OR REPLACE FUNCTION public.claim_stake(
    p_stake_id uuid
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'auth', 'extensions', 'pg_temp'
AS $$
DECLARE
    v_uid uuid;
    v_stake record;
    v_reward numeric;
    v_total_payout numeric;
    v_days_staked integer;
BEGIN
    v_uid := auth.uid();
    IF v_uid IS NULL THEN
        RAISE EXCEPTION 'Not authenticated';
    END IF;

    -- A. Fetch and Lock the Stake
    SELECT * INTO v_stake
    FROM public.staked_assets
    WHERE id = p_stake_id AND user_id = v_uid
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Stake not found';
    END IF;

    IF v_stake.status <> 'locked' THEN
        RAISE EXCEPTION 'Stake is already %', v_stake.status;
    END IF;

    IF now() < v_stake.unlocked_at THEN
        RAISE EXCEPTION 'Stake is still locked until %', v_stake.unlocked_at;
    END IF;

    -- B. Calculate Rewards
    -- Rewards = Amount * APY * (Duration / 365)
    -- We use the original duration_days for the calculation
    v_reward := (v_stake.amount * v_stake.apy * (v_stake.duration_days::numeric / 365.0));
    v_total_payout := v_stake.amount + v_reward;

    -- C. Update Wallet
    UPDATE public.wallets
    SET balance = balance + v_total_payout,
        updated_at = now()
    WHERE user_id = v_uid;

    -- D. Update Stake Status
    UPDATE public.staked_assets
    SET status = 'claimed'
    WHERE id = p_stake_id;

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
        v_total_payout,
        'STAKING_REWARD',
        p_stake_id,
        'Claimed stake with resonance yield (Reward: ' || ROUND(v_reward, 4) || ')',
        'COMPLETED'
    );

    RETURN json_build_object(
        'success', true,
        'amount_returned', v_stake.amount,
        'reward', v_reward,
        'total_payout', v_total_payout
    );
END;
$$;

-- 2. Grants
REVOKE ALL ON FUNCTION public.claim_stake(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.claim_stake(uuid) TO authenticated;

NOTIFY pgrst, 'reload schema';

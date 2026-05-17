-- Phase 4.1: Neural Staking Logic Hardening
-- This migration ensures that staking coins correctly deducts from the user's profile
-- and handles the lifecycle of staked assets.

-- 1. Trigger Function: fn_stake_coins
CREATE OR REPLACE FUNCTION public.fn_stake_coins()
RETURNS TRIGGER AS $$
BEGIN
    -- Check if user has enough coins
    IF (SELECT coins FROM public.profiles WHERE id = NEW.user_id) < NEW.amount THEN
        RAISE EXCEPTION 'Insufficient coins for neural staking';
    END IF;

    -- Deduct coins from profile
    UPDATE public.profiles 
    SET coins = coins - NEW.amount 
    WHERE id = NEW.user_id;

    -- Log the transaction
    INSERT INTO public.transactions (user_id, type, amount, description, status)
    VALUES (NEW.user_id, 'staking', -NEW.amount, 'Locked ' || NEW.amount || ' coins for ' || NEW.duration_days || ' days', 'completed');

    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 2. Bind trigger to staked_assets
DROP TRIGGER IF EXISTS trg_stake_coins ON public.staked_assets;
CREATE TRIGGER trg_stake_coins
BEFORE INSERT ON public.staked_assets
FOR EACH ROW EXECUTE FUNCTION public.fn_stake_coins();

-- 3. Trigger Function: fn_unlock_stake
-- Automatically runs when a stake status changes to 'unlocked' (to be called by a cron or manual claim)
CREATE OR REPLACE FUNCTION public.fn_unlock_stake()
RETURNS TRIGGER AS $$
DECLARE
    reward_amount NUMERIC;
BEGIN
    IF (OLD.status = 'locked' AND NEW.status = 'unlocked') THEN
        -- Calculate reward: Amount * APY
        reward_amount := OLD.amount * OLD.apy;
        
        -- Return principal + reward to profile
        UPDATE public.profiles 
        SET coins = coins + OLD.amount + reward_amount 
        WHERE id = OLD.user_id;

        -- Log the transaction
        INSERT INTO public.transactions (user_id, type, amount, description, status)
        VALUES (OLD.user_id, 'staking_reward', OLD.amount + reward_amount, 'Unlocked stake principal and earned resonance yield', 'completed');
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 4. Bind trigger for unlocking
DROP TRIGGER IF EXISTS trg_unlock_stake ON public.staked_assets;
CREATE TRIGGER trg_unlock_stake
AFTER UPDATE OF status ON public.staked_assets
FOR EACH ROW EXECUTE FUNCTION public.fn_unlock_stake();

-- 5. Social Credit Manifestation
-- Calculate Financial Resonance Score (0-1000)
-- Based on: Total Staked, Transaction Velocity, and Fraud Sentry status.
CREATE OR REPLACE FUNCTION public.calculate_social_credit(p_user_id UUID)
RETURNS INTEGER AS $$
DECLARE
    score INTEGER := 750; -- Base score
    staked_sum NUMERIC;
    tx_count INTEGER;
BEGIN
    -- 1. Bonus for staking activity
    SELECT COALESCE(SUM(amount), 0) INTO staked_sum FROM public.staked_assets WHERE user_id = p_user_id AND status = 'locked';
    score := score + LEAST(150, (staked_sum / 100)::INTEGER);

    -- 2. Bonus for transaction consistency
    SELECT COUNT(*) INTO tx_count FROM public.transactions WHERE user_id = p_user_id AND created_at > (NOW() - INTERVAL '30 days');
    score := score + LEAST(100, tx_count * 2);

    -- 3. Cap at 1000
    RETURN LEAST(1000, score);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

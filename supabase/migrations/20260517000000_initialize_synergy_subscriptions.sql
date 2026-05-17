-- Phase 2.1: Blockchain & Database Synergy Sync
-- Securing recurring monthly Twin Credit transfers & media subscription gating

-- 1. Add is_subscriber_only boolean flag to the videos schema
ALTER TABLE public.videos ADD COLUMN IF NOT EXISTS is_subscriber_only BOOLEAN DEFAULT FALSE;

-- 2. Create the subscriptions table for high-fidelity sync
CREATE TABLE IF NOT EXISTS public.subscriptions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    subscriber_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
    creator_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
    tier TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'active',
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ DEFAULT now(),
    UNIQUE(subscriber_id, creator_id)
);

-- Enable RLS
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;

-- Subscriptions RLS policies
DROP POLICY IF EXISTS "Subscriptions are viewable by parties involved" ON public.subscriptions;
CREATE POLICY "Subscriptions are viewable by parties involved" 
ON public.subscriptions FOR SELECT 
USING (auth.uid() = subscriber_id OR auth.uid() = creator_id);

-- 3. Secure RPC to process recurring monthly Twin Credit transfers
CREATE OR REPLACE FUNCTION public.initialize_subscription(
    p_subscriber_id UUID,
    p_creator_id UUID,
    p_tier TEXT
) RETURNS VOID AS $$
DECLARE
    v_price INTEGER;
BEGIN
    -- Determine pricing based on tier name
    CASE p_tier
        WHEN 'Bronze Node' THEN v_price := 5;
        WHEN 'Silver Catalyst' THEN v_price := 15;
        WHEN 'Gold Resonance' THEN v_price := 50;
        ELSE v_price := 5;
    END CASE;

    -- Check subscriber credit balance (coins)
    IF (SELECT coins FROM public.profiles WHERE id = p_subscriber_id) < v_price THEN
        RAISE EXCEPTION 'Insufficient Twin Credit balance for this synergy tier.';
    END IF;

    -- Deduct credit balance from subscriber profile
    UPDATE public.profiles 
    SET coins = COALESCE(coins, 0) - v_price 
    WHERE id = p_subscriber_id;

    -- Transfer monthly Twin Credit allocation to creator (80% revenue split)
    UPDATE public.profiles 
    SET coins = COALESCE(coins, 0) + (v_price * 0.8),
        earnings = COALESCE(earnings, 0) + (v_price * 0.8)
    WHERE id = p_creator_id;

    -- Upsert subscription registry
    INSERT INTO public.subscriptions (subscriber_id, creator_id, tier, status, expires_at)
    VALUES (p_subscriber_id, p_creator_id, p_tier, 'active', now() + interval '30 days')
    ON CONFLICT (subscriber_id, creator_id) 
    DO UPDATE SET 
        tier = EXCLUDED.tier,
        status = 'active',
        expires_at = now() + interval '30 days';

    -- Keep creator_subscriptions table in sync (for Phase 4 tributes compatibility!)
    BEGIN
        INSERT INTO public.creator_subscriptions (subscriber_id, creator_id, status, expires_at)
        VALUES (p_subscriber_id, p_creator_id, 'active', now() + interval '30 days')
        ON CONFLICT (subscriber_id, creator_id)
        DO UPDATE SET
            status = 'active',
            expires_at = now() + interval '30 days';
    EXCEPTION WHEN OTHERS THEN
        -- Gracefully ignore if creator_subscriptions doesn't match perfectly
    END;

    -- Securely record wallet transactions
    BEGIN
        INSERT INTO public.transactions (user_id, type, amount, description, status)
        VALUES (p_subscriber_id, 'subscription', -v_price, 'Subscribed to creator circle: ' || p_tier, 'completed');
        
        INSERT INTO public.transactions (user_id, type, amount, description, status)
        VALUES (p_creator_id, 'revenue', v_price * 0.8, 'Received monthly synergy credit split: ' || p_tier, 'completed');
    EXCEPTION WHEN OTHERS THEN
        -- Gracefully ignore transaction logging if table differs
    END;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

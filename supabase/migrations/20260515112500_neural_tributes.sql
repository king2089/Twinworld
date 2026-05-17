-- Phase 4.2: Social Monetization Infrastructure (Neural Tributes)
-- Enabling recurring, coin-based access to premium creator nodes.

-- 1. Subscription Tiers Manifest
CREATE TABLE IF NOT EXISTS public.creator_subscription_tiers (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    creator_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    description TEXT,
    price_coins INTEGER NOT NULL DEFAULT 500,
    created_at TIMESTAMPTZ DEFAULT now()
);

-- 2. Active Subscriptions Registry
CREATE TABLE IF NOT EXISTS public.creator_subscriptions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    subscriber_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
    creator_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
    tier_id UUID REFERENCES public.creator_subscription_tiers(id) ON DELETE SET NULL,
    status TEXT DEFAULT 'active', -- active, canceled, expired
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ DEFAULT now(),
    UNIQUE(subscriber_id, creator_id)
);

-- 3. RLS for Subscriptions
ALTER TABLE public.creator_subscription_tiers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.creator_subscriptions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Subscription tiers are viewable by everyone" ON public.creator_subscription_tiers;
CREATE POLICY "Subscription tiers are viewable by everyone" 
ON public.creator_subscription_tiers FOR SELECT 
USING (true);

DROP POLICY IF EXISTS "Creators can manage their own tiers" ON public.creator_subscription_tiers;
CREATE POLICY "Creators can manage their own tiers" 
ON public.creator_subscription_tiers FOR ALL 
USING (auth.uid() = creator_id);

DROP POLICY IF EXISTS "Subscriptions are viewable by parties involved" ON public.creator_subscriptions;
CREATE POLICY "Subscriptions are viewable by parties involved" 
ON public.creator_subscriptions FOR SELECT 
USING (auth.uid() = subscriber_id OR auth.uid() = creator_id);

-- 4. RPC: purchase_subscription
-- Atomic handshake for recurring tribute manifestation.
CREATE OR REPLACE FUNCTION public.purchase_subscription(
    p_creator_id UUID,
    p_tier_id UUID
) RETURNS VOID AS $$
DECLARE
    v_price INTEGER;
    v_subscriber_id UUID := auth.uid();
BEGIN
    -- 1. Get tier price
    SELECT price_coins INTO v_price FROM public.creator_subscription_tiers WHERE id = p_tier_id;
    
    IF v_price IS NULL THEN
        RAISE EXCEPTION 'Subscription tier not found';
    END IF;

    -- 2. Check subscriber balance
    IF (SELECT coins FROM public.profiles WHERE id = v_subscriber_id) < v_price THEN
        RAISE EXCEPTION 'Insufficient coins for neural tribute';
    END IF;

    -- 3. Deduct from subscriber
    UPDATE public.profiles SET coins = coins - v_price WHERE id = v_subscriber_id;

    -- 4. Add to creator earnings (80% revenue share)
    UPDATE public.profiles SET earnings = earnings + (v_price * 0.8) WHERE id = p_creator_id;

    -- 5. Upsert subscription registry
    INSERT INTO public.creator_subscriptions (subscriber_id, creator_id, tier_id, expires_at)
    VALUES (v_subscriber_id, p_creator_id, p_tier_id, now() + interval '30 days')
    ON CONFLICT (subscriber_id, creator_id) 
    DO UPDATE SET 
        tier_id = EXCLUDED.tier_id,
        status = 'active',
        expires_at = now() + interval '30 days';

    -- 6. Log transactions
    INSERT INTO public.transactions (user_id, type, amount, description, status)
    VALUES (v_subscriber_id, 'subscription', -v_price, 'Subscribed to creator node', 'completed');
    
    INSERT INTO public.transactions (user_id, type, amount, description, status)
    VALUES (p_creator_id, 'revenue', v_price * 0.8, 'Received neural tribute from subscriber', 'completed');

END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

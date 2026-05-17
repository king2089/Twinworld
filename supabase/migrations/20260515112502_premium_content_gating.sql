-- Phase 4.2: Premium Content Gating
-- Enabling creators to mark specific nodes as 'Premium' requiring an active tribute.

-- 1. Update Videos Table
ALTER TABLE public.videos 
ADD COLUMN IF NOT EXISTS is_premium BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS required_tier_id UUID REFERENCES public.creator_subscription_tiers(id) ON DELETE SET NULL;

-- 2. Manifestation Logic: Check for access
-- This RPC checks if a user has access to a specific video node.
CREATE OR REPLACE FUNCTION public.check_video_access(p_video_id UUID, p_user_id UUID)
RETURNS BOOLEAN AS $$
DECLARE
    v_creator_id UUID;
    v_is_premium BOOLEAN;
    v_required_tier UUID;
BEGIN
    -- 1. Get video info
    SELECT user_id, is_premium, required_tier_id 
    INTO v_creator_id, v_is_premium, v_required_tier
    FROM public.videos 
    WHERE id = p_video_id;

    -- 2. If not premium, everyone has access
    IF NOT v_is_premium THEN
        RETURN true;
    END IF;

    -- 3. Owner always has access
    IF v_creator_id = p_user_id THEN
        RETURN true;
    END IF;

    -- 4. Check for active subscription
    RETURN EXISTS (
        SELECT 1 FROM public.creator_subscriptions 
        WHERE subscriber_id = p_user_id 
        AND creator_id = v_creator_id 
        AND status = 'active'
        AND expires_at > now()
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Add mode_updated_at to track the 30-day cooldown
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS mode_updated_at timestamp with time zone;

-- Create Artist Stats table
CREATE TABLE IF NOT EXISTS public.artist_stats (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
    total_streams bigint DEFAULT 0,
    total_likes bigint DEFAULT 0,
    total_shares bigint DEFAULT 0,
    current_balance decimal(10,2) DEFAULT 0.00,
    pending_payouts decimal(10,2) DEFAULT 0.00,
    updated_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
    CONSTRAINT artist_stats_user_id_key UNIQUE (user_id)
);

-- RLS for artist_stats
ALTER TABLE public.artist_stats ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view their own artist stats" 
ON public.artist_stats FOR SELECT 
USING (auth.uid() = user_id);

-- Function to increment artist stats with validation
CREATE OR REPLACE FUNCTION increment_artist_stat(
    target_user_id uuid,
    stat_type text,
    increment_by bigint
)
RETURNS void AS $$
BEGIN
    IF stat_type NOT IN ('streams', 'likes', 'shares') THEN
        RAISE EXCEPTION 'Invalid stat_type: %. Must be one of: streams, likes, shares', stat_type
        USING ERRCODE = '22023';
    END IF;

    INSERT INTO public.artist_stats (user_id, total_streams, total_likes, total_shares)
    VALUES (target_user_id, 
            CASE WHEN stat_type = 'streams' THEN increment_by ELSE 0 END,
            CASE WHEN stat_type = 'likes' THEN increment_by ELSE 0 END,
            CASE WHEN stat_type = 'shares' THEN increment_by ELSE 0 END)
    ON CONFLICT (user_id) DO UPDATE SET
        total_streams = CASE WHEN stat_type = 'streams' THEN artist_stats.total_streams + increment_by ELSE artist_stats.total_streams END,
        total_likes = CASE WHEN stat_type = 'likes' THEN artist_stats.total_likes + increment_by ELSE artist_stats.total_likes END,
        total_shares = CASE WHEN stat_type = 'shares' THEN artist_stats.total_shares + increment_by ELSE artist_stats.total_shares END,
        updated_at = now();
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Security Hardening: Restricted Execution
REVOKE ALL ON FUNCTION increment_artist_stat(uuid, text, bigint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION increment_artist_stat(uuid, text, bigint) TO authenticated;
GRANT EXECUTE ON FUNCTION increment_artist_stat(uuid, text, bigint) TO service_role;


-- Create Creator Stats table
CREATE TABLE IF NOT EXISTS public.creator_stats (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
    total_views bigint DEFAULT 0,
    total_likes bigint DEFAULT 0,
    total_shares bigint DEFAULT 0,
    current_balance decimal(10,2) DEFAULT 0.00,
    pending_payouts decimal(10,2) DEFAULT 0.00,
    updated_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
    CONSTRAINT creator_stats_user_id_key UNIQUE (user_id)
);

-- RLS for creator_stats
ALTER TABLE public.creator_stats ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view their own creator stats" 
ON public.creator_stats FOR SELECT 
USING (auth.uid() = user_id);

-- Function to increment creator stats with validation
CREATE OR REPLACE FUNCTION increment_creator_stat(
    target_user_id uuid,
    stat_type text,
    increment_by bigint
)
RETURNS void AS $$
BEGIN
    IF stat_type NOT IN ('views', 'likes', 'shares') THEN
        RAISE EXCEPTION 'Invalid stat_type: %. Must be one of: views, likes, shares', stat_type
        USING ERRCODE = '22023';
    END IF;

    INSERT INTO public.creator_stats (user_id, total_views, total_likes, total_shares)
    VALUES (target_user_id, 
            CASE WHEN stat_type = 'views' THEN increment_by ELSE 0 END,
            CASE WHEN stat_type = 'likes' THEN increment_by ELSE 0 END,
            CASE WHEN stat_type = 'shares' THEN increment_by ELSE 0 END)
    ON CONFLICT (user_id) DO UPDATE SET
        total_views = CASE WHEN stat_type = 'views' THEN creator_stats.total_views + increment_by ELSE creator_stats.total_views END,
        total_likes = CASE WHEN stat_type = 'likes' THEN creator_stats.total_likes + increment_by ELSE creator_stats.total_likes END,
        total_shares = CASE WHEN stat_type = 'shares' THEN creator_stats.total_shares + increment_by ELSE creator_stats.total_shares END,
        updated_at = now();
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Security Hardening: Restricted Execution
REVOKE ALL ON FUNCTION increment_creator_stat(uuid, text, bigint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION increment_creator_stat(uuid, text, bigint) TO authenticated;
GRANT EXECUTE ON FUNCTION increment_creator_stat(uuid, text, bigint) TO service_role;

-- Add withdraw_creator_earnings and withdraw_artist_earnings and withdraw_gamer_earnings? 
-- Let's just update the existing withdraw_blogger_earnings or create a generic one later.
-- For now, the stats tables are what we need.

NOTIFY pgrst, 'reload schema';

-- Generic withdrawal function
CREATE OR REPLACE FUNCTION public.withdraw_active_mode_earnings(
    p_user_id uuid,
    p_amount decimal,
    p_payout_method text DEFAULT 'standard',
    p_fee decimal DEFAULT 0.00,
    p_stripe_payout_id text DEFAULT NULL
)
RETURNS boolean AS $$
DECLARE
    v_profile record;
    v_balance decimal;
    v_total_debit decimal;
    v_active_mode text;
BEGIN
    v_total_debit := p_amount + p_fee;

    SELECT artist_mode_active, creator_mode_active, gamer_mode_active, blogger_mode_active
    INTO v_profile
    FROM public.profiles
    WHERE id = p_user_id;

    IF v_profile.artist_mode_active THEN
        v_active_mode := 'artist';
        SELECT current_balance INTO v_balance FROM public.artist_stats WHERE user_id = p_user_id FOR UPDATE;
    ELSIF v_profile.creator_mode_active THEN
        v_active_mode := 'creator';
        SELECT current_balance INTO v_balance FROM public.creator_stats WHERE user_id = p_user_id FOR UPDATE;
    ELSIF v_profile.gamer_mode_active THEN
        v_active_mode := 'gamer';
        SELECT current_balance INTO v_balance FROM public.gamer_stats WHERE user_id = p_user_id FOR UPDATE;
    ELSE
        v_active_mode := 'blogger';
        SELECT current_balance INTO v_balance FROM public.blogger_stats WHERE user_id = p_user_id FOR UPDATE;
    END IF;

    IF v_balance IS NULL OR v_balance < v_total_debit THEN
        RAISE EXCEPTION 'Insufficient balance for withdrawal';
    END IF;

    IF v_active_mode = 'artist' THEN
        UPDATE public.artist_stats SET current_balance = current_balance - v_total_debit WHERE user_id = p_user_id;
    ELSIF v_active_mode = 'creator' THEN
        UPDATE public.creator_stats SET current_balance = current_balance - v_total_debit WHERE user_id = p_user_id;
    ELSIF v_active_mode = 'gamer' THEN
        UPDATE public.gamer_stats SET current_balance = current_balance - v_total_debit WHERE user_id = p_user_id;
    ELSE
        UPDATE public.blogger_stats SET current_balance = current_balance - v_total_debit WHERE user_id = p_user_id;
    END IF;

    -- Note: Profiles earnings is often calculated, or we need to debit it too if it's the sum.
    UPDATE public.profiles SET earnings = earnings - v_total_debit WHERE id = p_user_id;

    INSERT INTO public.wallet_transactions (
        user_id,
        amount,
        type,
        status,
        metadata
    ) VALUES (
        p_user_id,
        -p_amount,
        'WITHDRAWAL',
        'completed',
        jsonb_build_object(
            'payout_method', p_payout_method,
            'fee', p_fee,
            'total_debit', v_total_debit,
            'stripe_payout_id', p_stripe_payout_id,
            'mode', v_active_mode
        )
    );

    IF p_fee > 0 THEN
        INSERT INTO public.wallet_transactions (
            user_id,
            amount,
            type,
            status,
            metadata
        ) VALUES (
            p_user_id,
            -p_fee,
            'FEE',
            'completed',
            jsonb_build_object('fee_type', 'instant_payout', 'stripe_payout_id', p_stripe_payout_id)
        );
    END IF;

    RETURN true;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION public.withdraw_active_mode_earnings(uuid, decimal, text, decimal, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.withdraw_active_mode_earnings(uuid, decimal, text, decimal, text) TO service_role;


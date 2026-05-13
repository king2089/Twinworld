-- Create Blogger Stats table
DROP TABLE IF EXISTS public.blogger_stats CASCADE;
CREATE TABLE public.blogger_stats (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
    total_views bigint DEFAULT 0,
    total_likes bigint DEFAULT 0,
    total_shares bigint DEFAULT 0,
    total_comments bigint DEFAULT 0,
    current_balance decimal(10,2) DEFAULT 0.00,
    pending_payouts decimal(10,2) DEFAULT 0.00,
    updated_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- RLS for blogger_stats
ALTER TABLE public.blogger_stats ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own blogger stats" 
ON public.blogger_stats FOR SELECT 
USING (auth.uid() = user_id);

-- Add unique constraint to enable ON CONFLICT
ALTER TABLE public.blogger_stats ADD CONSTRAINT blogger_stats_user_id_key UNIQUE (user_id);

-- Function to increment blogger stats with validation
CREATE OR REPLACE FUNCTION increment_blogger_stat(
    target_user_id uuid,
    stat_type text,
    increment_by bigint
)
RETURNS void AS $$
BEGIN
    -- Sentient Validation
    IF stat_type NOT IN ('views', 'likes', 'shares', 'comments') THEN
        RAISE EXCEPTION 'Invalid stat_type: %. Must be one of: views, likes, shares, comments', stat_type
        USING ERRCODE = '22023';
    END IF;

    INSERT INTO public.blogger_stats (user_id, total_views, total_likes, total_shares, total_comments)
    VALUES (target_user_id, 
            CASE WHEN stat_type = 'views' THEN increment_by ELSE 0 END,
            CASE WHEN stat_type = 'likes' THEN increment_by ELSE 0 END,
            CASE WHEN stat_type = 'shares' THEN increment_by ELSE 0 END,
            CASE WHEN stat_type = 'comments' THEN increment_by ELSE 0 END)
    ON CONFLICT (user_id) DO UPDATE SET
        total_views = CASE WHEN stat_type = 'views' THEN blogger_stats.total_views + increment_by ELSE blogger_stats.total_views END,
        total_likes = CASE WHEN stat_type = 'likes' THEN blogger_stats.total_likes + increment_by ELSE blogger_stats.total_likes END,
        total_shares = CASE WHEN stat_type = 'shares' THEN blogger_stats.total_shares + increment_by ELSE blogger_stats.total_shares END,
        total_comments = CASE WHEN stat_type = 'comments' THEN blogger_stats.total_comments + increment_by ELSE blogger_stats.total_comments END,
        updated_at = now();
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Security Hardening: Restricted Execution
REVOKE ALL ON FUNCTION increment_blogger_stat(uuid, text, bigint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION increment_blogger_stat(uuid, text, bigint) TO authenticated;
GRANT EXECUTE ON FUNCTION increment_blogger_stat(uuid, text, bigint) TO service_role;

-- Seed initial stats for the owner (Reset to 0 as requested)
INSERT INTO public.blogger_stats (user_id, total_views, total_likes, total_shares, total_comments, current_balance, pending_payouts)
VALUES ('6c845bf5-cccf-4f3e-a155-8b8c60cab073', 0, 0, 0, 0, 0.00, 0.00)
ON CONFLICT (user_id) DO UPDATE SET
    total_views = 0,
    total_likes = 0,
    total_shares = 0,
    total_comments = 0,
    current_balance = 0.00,
    pending_payouts = 0.00,
    updated_at = now();

-- Notify PostgREST to reload schema
NOTIFY pgrst, 'reload schema';

-- Categorical Dimensions v2.9.3 (ARCHITECT_MANIFEST)
-- This migration establishes the category-based filtering and rising creator manifestation logic.

-- 1. Manifest Category Columns
DO $$ 
BEGIN 
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='videos' AND column_name='category') THEN
        ALTER TABLE public.videos ADD COLUMN category text DEFAULT 'All';
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='profiles' AND column_name='primary_category') THEN
        ALTER TABLE public.profiles ADD COLUMN primary_category text DEFAULT 'All';
    END IF;
END $$;

-- 2. Create index for fast category filtering
CREATE INDEX IF NOT EXISTS idx_videos_category ON public.videos(category);
CREATE INDEX IF NOT EXISTS idx_profiles_primary_category ON public.profiles(primary_category);

-- 3. Manifest 'Rising Creators' View for Discovery
-- Identifies creators with the highest view/follow velocity in the last 24 hours.
CREATE OR REPLACE VIEW public.discovery_rising_creators AS
SELECT 
    p.id as user_id,
    p.username,
    p.avatar_url,
    p.full_name,
    p.primary_category as category,
    COALESCE(v.total_views, 0) as total_views,
    COALESCE(v.video_count, 0) as video_count
FROM public.profiles p
LEFT JOIN (
    SELECT 
        user_id, 
        SUM(views) as total_views,
        COUNT(*) as video_count
    FROM public.videos
    WHERE created_at > (now() - interval '7 days')
    GROUP BY user_id
) v ON p.id = v.user_id
WHERE v.total_views > 0
ORDER BY v.total_views DESC;

-- 4. Update Unified Discovery Search RPC
-- Now supports strict category-based manifestation if requested.
CREATE OR REPLACE FUNCTION public.search_discovery(p_query text, p_category text DEFAULT 'All')
RETURNS jsonb AS $$
DECLARE
    v_users jsonb;
    v_videos jsonb;
    v_live jsonb;
BEGIN
    -- Search Identities
    SELECT jsonb_agg(u) INTO v_users
    FROM (
        SELECT id, username, avatar_url, full_name, is_artist, verified, artist_verified
        FROM public.profiles
        WHERE (username ILIKE '%' || p_query || '%' OR full_name ILIKE '%' || p_query || '%')
          AND (p_category = 'All' OR primary_category = p_category)
        LIMIT 10
    ) u;

    -- Search Vibe Nodes
    SELECT jsonb_agg(v) INTO v_videos
    FROM (
        SELECT v.*, p.username as creator_name, p.avatar_url as creator_avatar
        FROM public.videos v
        LEFT JOIN public.profiles p ON v.user_id = p.id
        WHERE v.caption ILIKE '%' || p_query || '%'
          AND v.is_published = true
          AND (p_category = 'All' OR v.category = p_category)
        ORDER BY v.created_at DESC
        LIMIT 12
    ) v;

    -- Search Live Transmissions
    SELECT jsonb_agg(l) INTO v_live
    FROM (
        SELECT l.*, p.username, p.avatar_url
        FROM public.live_sessions l
        LEFT JOIN public.profiles p ON l.user_id = p.id
        WHERE l.is_active = true
          AND (l.title ILIKE '%' || p_query || '%' OR p.username ILIKE '%' || p_query || '%')
          AND (p_category = 'All' OR p.primary_category = p_category)
        LIMIT 5
    ) l;

    RETURN jsonb_build_object(
        'identities', COALESCE(v_users, '[]'::jsonb),
        'vibes', COALESCE(v_videos, '[]'::jsonb),
        'live', COALESCE(v_live, '[]'::jsonb)
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 5. Helper Function: Get Category-Specific Rising Creators
CREATE OR REPLACE FUNCTION public.get_rising_creators_by_category(p_category text, p_limit int DEFAULT 10)
RETURNS SETOF public.discovery_rising_creators AS $$
BEGIN
    RETURN QUERY
    SELECT *
    FROM public.discovery_rising_creators
    WHERE (p_category = 'All' OR category = p_category)
    LIMIT p_limit;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Notify PostgREST
NOTIFY pgrst, 'reload schema';

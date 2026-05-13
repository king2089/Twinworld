-- Discovery Infrastructure v2.9.2 (ARCHITECT_MANIFEST)
-- This migration establishes the multi-dimensional search indexes and live transmission registry.

-- 1. Enable pg_trgm for high-fidelity fuzzy searching
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- 2. Manifest Neural Search Indexes
-- Profiles: Optimized for identity discovery
CREATE INDEX IF NOT EXISTS idx_profiles_username_trgm ON public.profiles USING gin (username gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_profiles_full_name_trgm ON public.profiles USING gin (full_name gin_trgm_ops);

-- Videos: Optimized for vibe/content discovery (Corrected to use caption)
CREATE INDEX IF NOT EXISTS idx_videos_caption_trgm ON public.videos USING gin (caption gin_trgm_ops);

-- 3. Live Transmissions Registry
-- Tracks active neural broadcasts across the dimension
CREATE TABLE IF NOT EXISTS public.live_sessions (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
    title text DEFAULT 'Neural Transmission',
    viewer_count int DEFAULT 0,
    is_active boolean DEFAULT true,
    created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Idempotently add missing columns to live_sessions
DO $$ 
BEGIN 
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='live_sessions' AND column_name='stream_key') THEN
        ALTER TABLE public.live_sessions ADD COLUMN stream_key text;
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='live_sessions' AND column_name='started_at') THEN
        ALTER TABLE public.live_sessions ADD COLUMN started_at timestamp with time zone DEFAULT now();
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='live_sessions' AND column_name='metadata') THEN
        ALTER TABLE public.live_sessions ADD COLUMN metadata jsonb DEFAULT '{}'::jsonb;
    END IF;
END $$;

-- Enable RLS for live_sessions
ALTER TABLE public.live_sessions ENABLE ROW LEVEL SECURITY;

-- Permissions for live_sessions
DROP POLICY IF EXISTS "Public can view active live sessions" ON public.live_sessions;
CREATE POLICY "Public can view active live sessions"
ON public.live_sessions FOR SELECT
USING (is_active = true);

DROP POLICY IF EXISTS "Users can manage their own live sessions" ON public.live_sessions;
CREATE POLICY "Users can manage their own live sessions"
ON public.live_sessions FOR ALL
USING (auth.uid() = user_id);

-- 4. Unified Discovery Search RPC
-- Orchestrates a multi-dimensional search across identities, vibes, and live states.
CREATE OR REPLACE FUNCTION public.search_discovery(p_query text)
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
        WHERE username ILIKE '%' || p_query || '%'
           OR full_name ILIKE '%' || p_query || '%'
        LIMIT 10
    ) u;

    -- Search Vibe Nodes (Corrected to caption and is_published)
    SELECT jsonb_agg(v) INTO v_videos
    FROM (
        SELECT v.*, p.username as creator_name, p.avatar_url as creator_avatar
        FROM public.videos v
        LEFT JOIN public.profiles p ON v.user_id = p.id
        WHERE v.caption ILIKE '%' || p_query || '%'
          AND v.is_published = true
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
        LIMIT 5
    ) l;

    RETURN jsonb_build_object(
        'identities', COALESCE(v_users, '[]'::jsonb),
        'vibes', COALESCE(v_videos, '[]'::jsonb),
        'live', COALESCE(v_live, '[]'::jsonb)
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant access to search function
GRANT EXECUTE ON FUNCTION public.search_discovery(text) TO authenticated, anon;

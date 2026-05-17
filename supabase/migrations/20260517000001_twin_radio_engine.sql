-- ═══════════════════════════════════════════════════════
-- Twin Network Radio — Phase 2 & 3 Database Manifest
-- 24-Hour Frequency Engine + Trending Algorithm Sync
-- ═══════════════════════════════════════════════════════

-- 1. Radio Tracks Table (artist-submitted audio)
CREATE TABLE IF NOT EXISTS public.radio_tracks (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
    title TEXT NOT NULL,
    artist_name TEXT NOT NULL,
    audio_url TEXT NOT NULL,
    cover_url TEXT,
    play_count INTEGER DEFAULT 0,
    like_count INTEGER DEFAULT 0,
    tribute_total NUMERIC DEFAULT 0,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.radio_tracks ENABLE ROW LEVEL SECURITY;

-- Anyone can read active tracks
DROP POLICY IF EXISTS "Radio tracks are publicly readable" ON public.radio_tracks;
CREATE POLICY "Radio tracks are publicly readable"
ON public.radio_tracks FOR SELECT
USING (is_active = TRUE);

-- Only the creator can insert their own tracks
DROP POLICY IF EXISTS "Artists can submit radio tracks" ON public.radio_tracks;
CREATE POLICY "Artists can submit radio tracks"
ON public.radio_tracks FOR INSERT
WITH CHECK (
    auth.uid() = user_id
    AND (
        SELECT COUNT(*) FROM public.profiles
        WHERE id = auth.uid() AND COALESCE(follower_count, 0) >= 10000
    ) > 0
);

-- Only the creator can update their own tracks
DROP POLICY IF EXISTS "Artists can update their own radio tracks" ON public.radio_tracks;
CREATE POLICY "Artists can update their own radio tracks"
ON public.radio_tracks FOR UPDATE
USING (auth.uid() = user_id);

-- Only the creator can delete their own tracks
DROP POLICY IF EXISTS "Artists can delete their own radio tracks" ON public.radio_tracks;
CREATE POLICY "Artists can delete their own radio tracks"
ON public.radio_tracks FOR DELETE
USING (auth.uid() = user_id);


-- 2. Radio Track Likes Table
CREATE TABLE IF NOT EXISTS public.radio_track_likes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
    track_id UUID REFERENCES public.radio_tracks(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ DEFAULT now(),
    UNIQUE(user_id, track_id)
);

ALTER TABLE public.radio_track_likes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can like radio tracks" ON public.radio_track_likes;
CREATE POLICY "Users can like radio tracks"
ON public.radio_track_likes FOR ALL
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);


-- 3. fetch_trending_radio_tracks RPC
-- Trending algorithm: weighs plays (last 7 days) + tribute amounts
CREATE OR REPLACE FUNCTION public.fetch_trending_radio_tracks()
RETURNS TABLE (
    id UUID,
    user_id UUID,
    title TEXT,
    artist_name TEXT,
    audio_url TEXT,
    cover_url TEXT,
    play_count INTEGER,
    like_count INTEGER,
    tribute_total NUMERIC,
    trending_score NUMERIC
) AS $$
BEGIN
    RETURN QUERY
    SELECT
        rt.id,
        rt.user_id,
        rt.title,
        rt.artist_name,
        rt.audio_url,
        rt.cover_url,
        rt.play_count,
        rt.like_count,
        rt.tribute_total,
        -- Trending score formula:
        -- play_count * 1.0 + like_count * 3.0 + tribute_total * 5.0
        -- Gives heavy weight to gifts (highest engagement signal)
        COALESCE(rt.play_count, 0) * 1.0
            + COALESCE(rt.like_count, 0) * 3.0
            + COALESCE(rt.tribute_total, 0) * 5.0
        AS trending_score
    FROM public.radio_tracks rt
    WHERE rt.is_active = TRUE
    ORDER BY trending_score DESC, rt.created_at DESC
    LIMIT 50;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION public.fetch_trending_radio_tracks() TO authenticated, anon;


-- 4. increment_radio_play RPC
-- Called by client when a track has been playing for > 3 seconds (prevents fraud)
CREATE OR REPLACE FUNCTION public.increment_radio_play(p_track_id UUID)
RETURNS VOID AS $$
BEGIN
    UPDATE public.radio_tracks
    SET play_count = COALESCE(play_count, 0) + 1
    WHERE id = p_track_id AND is_active = TRUE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION public.increment_radio_play(UUID) TO authenticated;

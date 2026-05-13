-- Twin World Neural Sync: Music Trending Registry
-- Manifesting a high-fidelity registry to track song popularity and usage.

CREATE TABLE IF NOT EXISTS public.music_manifest (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    apple_music_id TEXT UNIQUE NOT NULL,
    title TEXT NOT NULL,
    artist TEXT NOT NULL,
    cover_url TEXT,
    manifest_count BIGINT DEFAULT 0, -- Tracks total 'reels' or videos created with this track
    vibe_intensity_avg FLOAT DEFAULT 0.0,
    last_synced_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Index for high-fidelity discovery lookups
CREATE INDEX IF NOT EXISTS idx_music_manifest_apple_id ON public.music_manifest(apple_music_id);
CREATE INDEX IF NOT EXISTS idx_music_manifest_popularity ON public.music_manifest(manifest_count DESC);

-- Neural Function: Increment manifestation count
CREATE OR REPLACE FUNCTION public.increment_music_manifest(track_id TEXT, track_title TEXT, track_artist TEXT, track_cover TEXT)
RETURNS void AS $$
BEGIN
    INSERT INTO public.music_manifest (apple_music_id, title, artist, cover_url, manifest_count)
    VALUES (track_id, track_title, track_artist, track_cover, 1)
    ON CONFLICT (apple_music_id) DO UPDATE SET
        manifest_count = public.music_manifest.manifest_count + 1,
        last_synced_at = NOW();
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Registry Documentation
COMMENT ON TABLE public.music_manifest IS 'Registry of musical frequencies manifested within the Twin World dimension.';
COMMENT ON COLUMN public.music_manifest.manifest_count IS 'Total number of video manifestations created with this musical frequency.';

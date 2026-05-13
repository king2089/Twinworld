-- Twin World Neural Sync: Denormalized Music Metadata
-- Hardening the videos table to store manifestation frequencies directly.
-- This ensures zero-latency audio playback during discovery.

ALTER TABLE public.videos 
ADD COLUMN IF NOT EXISTS music_name TEXT,
ADD COLUMN IF NOT EXISTS music_artist TEXT,
ADD COLUMN IF NOT EXISTS music_url TEXT,
ADD COLUMN IF NOT EXISTS music_cover TEXT;

-- Index for faster manifestation lookups
CREATE INDEX IF NOT EXISTS idx_videos_music_url ON public.videos(music_url);

-- Documentation
COMMENT ON COLUMN public.videos.music_name IS 'The title of the frequency manifested in this video.';
COMMENT ON COLUMN public.videos.music_artist IS 'The artist of the frequency manifested in this video.';
COMMENT ON COLUMN public.videos.music_url IS 'The preview URL for high-fidelity audio playback.';
COMMENT ON COLUMN public.videos.music_cover IS 'The artwork URL for visual frequency representation.';

-- Twin World Neural Sync: Music Link Manifest
-- Linking videos to the music trending registry for high-fidelity discovery.

ALTER TABLE public.videos 
ADD COLUMN IF NOT EXISTS music_id TEXT;

-- Documentation
COMMENT ON COLUMN public.videos.music_id IS 'The Apple Music ID of the frequency manifested in this video.';

-- Create index for faster join lookups during discovery
CREATE INDEX IF NOT EXISTS idx_videos_music_id ON public.videos(music_id);

-- Twin World Neural Sync: Add Preview URL to Music Manifest
-- Allows high-fidelity audio playback during feed discovery.

ALTER TABLE public.music_manifest
ADD COLUMN IF NOT EXISTS preview_url TEXT;

-- Update the increment function to handle the preview URL
CREATE OR REPLACE FUNCTION public.increment_music_manifest(
    track_id TEXT, 
    track_title TEXT, 
    track_artist TEXT, 
    track_cover TEXT,
    track_preview TEXT DEFAULT NULL
)
RETURNS void AS $$
BEGIN
    INSERT INTO public.music_manifest (apple_music_id, title, artist, cover_url, preview_url, manifest_count)
    VALUES (track_id, track_title, track_artist, track_cover, track_preview, 1)
    ON CONFLICT (apple_music_id) DO UPDATE SET
        manifest_count = public.music_manifest.manifest_count + 1,
        preview_url = COALESCE(track_preview, public.music_manifest.preview_url),
        last_synced_at = NOW();
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

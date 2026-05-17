-- Engagement Pipeline Hardening: Manifesting Security Definer across all RPCs
-- This ensures that anonymous and authenticated viewers can trigger counters 
-- (views, shares, etc.) even when the underlying table has owner-only UPDATE policies.

-- 1. Harden increment_views
CREATE OR REPLACE FUNCTION public.increment_views(video_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'auth', 'extensions', 'pg_temp'
AS $$
BEGIN
  UPDATE public.videos v
  SET views = COALESCE(v.views, 0) + 1
  WHERE v.id = increment_views.video_id;
END;
$$;

-- 2. Harden increment_shares
CREATE OR REPLACE FUNCTION public.increment_shares(p_video_id text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'auth', 'extensions', 'pg_temp'
AS $$
BEGIN
  UPDATE public.videos v
  SET shares_count = COALESCE(v.shares_count, 0) + 1
  WHERE v.id = p_video_id::uuid;
END;
$$;

-- 3. Harden increment_music_manifest (multi-overload)
CREATE OR REPLACE FUNCTION public.increment_music_manifest(
    track_id text, 
    track_title text, 
    track_artist text, 
    track_cover text, 
    track_preview text DEFAULT NULL::text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'auth', 'extensions', 'pg_temp'
AS $$
BEGIN
    INSERT INTO public.music_manifest (apple_music_id, title, artist, cover_url, preview_url, manifest_count)
    VALUES (track_id, track_title, track_artist, track_cover, track_preview, 1)
    ON CONFLICT (apple_music_id) DO UPDATE SET
        manifest_count = public.music_manifest.manifest_count + 1,
        preview_url = COALESCE(track_preview, public.music_manifest.preview_url),
        last_synced_at = NOW();
END;
$$;

-- 4. Ensure EXECUTE grants for all engagement RPCs
GRANT EXECUTE ON FUNCTION public.increment_views(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.increment_views(uuid) TO anon;

GRANT EXECUTE ON FUNCTION public.increment_shares(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.increment_shares(text) TO anon;

GRANT EXECUTE ON FUNCTION public.increment_music_manifest(text, text, text, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.increment_music_manifest(text, text, text, text, text) TO anon;

NOTIFY pgrst, 'reload schema';

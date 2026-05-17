-- Fix: like pipeline hardening
-- 1. toggle_video_like needs SECURITY DEFINER for consistent auth context
-- 2. trg_video_likes_to_collab needs SECURITY DEFINER + error absorber (same as trg_comments_to_collab fix)

-- 1. Re-create toggle_video_like as SECURITY DEFINER
--    Preserves existing logic exactly, just adds SECURITY DEFINER + search_path
DROP FUNCTION IF EXISTS public.toggle_video_like(uuid);
CREATE OR REPLACE FUNCTION public.toggle_video_like(video_id uuid)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'auth', 'extensions', 'pg_temp'
AS $$
DECLARE
  v_uid uuid;
  v_liked boolean;
  v_count integer;
BEGIN
  v_uid := (SELECT auth.uid());
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.video_likes vl
    WHERE vl.video_id = toggle_video_like.video_id
      AND vl.user_id = v_uid
  ) THEN
    DELETE FROM public.video_likes
    WHERE video_id = toggle_video_like.video_id
      AND user_id = v_uid;
    v_liked := false;
  ELSE
    INSERT INTO public.video_likes (video_id, user_id)
    VALUES (toggle_video_like.video_id, v_uid)
    ON CONFLICT (video_id, user_id) DO NOTHING;
    v_liked := true;
  END IF;

  SELECT COUNT(*)::int INTO v_count
  FROM public.video_likes
  WHERE video_id = toggle_video_like.video_id;

  -- Sync denormalized counts on videos table
  UPDATE public.videos
  SET likes = v_count,
      like_count = v_count
  WHERE id = toggle_video_like.video_id;

  RETURN json_build_object('liked', v_liked, 'like_count', v_count);
END;
$$;

-- 2. Re-create trg_video_likes_to_collab as SECURITY DEFINER with error absorber
CREATE OR REPLACE FUNCTION public.trg_video_likes_to_collab()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'auth', 'extensions', 'pg_temp'
AS $$
BEGIN
  BEGIN
    PERFORM public.create_collab_event_from_video(
      NEW.video_id,
      'like'::public.engagement_type,
      NEW.user_id,
      1,
      'organic',
      NEW.id
    );
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING '[CollabBridge] Like event skipped for video %: %', NEW.video_id, SQLERRM;
  END;
  RETURN NEW;
END;
$$;

-- 3. Ensure EXECUTE grants are present
GRANT EXECUTE ON FUNCTION public.toggle_video_like(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.toggle_video_like(uuid) TO anon;
GRANT EXECUTE ON FUNCTION public.trg_video_likes_to_collab() TO authenticated;
GRANT EXECUTE ON FUNCTION public.trg_video_likes_to_collab() TO service_role;

NOTIFY pgrst, 'reload schema';

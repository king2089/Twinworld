-- Fix: "column reference video_id is ambiguous" in toggle_video_like (Final Resolution)
-- The parameter name 'video_id' was colliding with column names even in ON CONFLICT blocks.
-- We rename the parameter in the function signature to 'p_video_id' to eliminate 
-- all possible namespace collisions.

DROP FUNCTION IF EXISTS public.toggle_video_like(uuid);

CREATE OR REPLACE FUNCTION public.toggle_video_like(p_video_id uuid)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'auth', 'extensions', 'pg_temp'
AS $$
DECLARE
  v_uid      uuid;
  v_liked    boolean;
  v_count    integer;
BEGIN
  v_uid := auth.uid();

  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  -- 1. Toggle the like
  IF EXISTS (
    SELECT 1 FROM public.video_likes
    WHERE video_id = p_video_id
      AND user_id  = v_uid
  ) THEN
    DELETE FROM public.video_likes
    WHERE video_id = p_video_id
      AND user_id  = v_uid;
    v_liked := false;
  ELSE
    INSERT INTO public.video_likes (video_id, user_id)
    VALUES (p_video_id, v_uid)
    ON CONFLICT (video_id, user_id) DO NOTHING;
    v_liked := true;
  END IF;

  -- 2. Get authoritative count
  SELECT COUNT(*)::int INTO v_count
  FROM public.video_likes
  WHERE video_id = p_video_id;

  -- 3. Sync denormalized counts on videos table
  UPDATE public.videos
  SET likes      = v_count,
      like_count = v_count
  WHERE id = p_video_id;

  RETURN json_build_object('liked', v_liked, 'like_count', v_count);
END;
$$;

-- Ensure grants remain in place
GRANT EXECUTE ON FUNCTION public.toggle_video_like(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.toggle_video_like(uuid) TO anon;
GRANT EXECUTE ON FUNCTION public.toggle_video_like(uuid) TO service_role;

NOTIFY pgrst, 'reload schema';

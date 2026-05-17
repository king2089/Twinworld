-- Fix: "column reference video_id is ambiguous" in toggle_video_like
-- Root cause: the function parameter 'video_id' and the table column 'video_id'
-- collide in the DELETE WHERE clause. Fix: copy the parameter into a local
-- variable (v_video_id) at the top of the function body.

CREATE OR REPLACE FUNCTION public.toggle_video_like(video_id uuid)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'auth', 'extensions', 'pg_temp'
AS $$
DECLARE
  v_uid      uuid;
  v_video_id uuid;  -- local copy avoids column/parameter ambiguity
  v_liked    boolean;
  v_count    integer;
BEGIN
  v_uid      := auth.uid();
  v_video_id := toggle_video_like.video_id;  -- explicit param reference once

  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.video_likes vl
    WHERE vl.video_id = v_video_id
      AND vl.user_id  = v_uid
  ) THEN
    DELETE FROM public.video_likes
    WHERE public.video_likes.video_id = v_video_id
      AND public.video_likes.user_id  = v_uid;
    v_liked := false;
  ELSE
    INSERT INTO public.video_likes (video_id, user_id)
    VALUES (v_video_id, v_uid)
    ON CONFLICT (video_id, user_id) DO NOTHING;
    v_liked := true;
  END IF;

  SELECT COUNT(*)::int INTO v_count
  FROM public.video_likes vl
  WHERE vl.video_id = v_video_id;

  -- Sync denormalized counts on videos table
  UPDATE public.videos v
  SET likes      = v_count,
      like_count = v_count
  WHERE v.id = v_video_id;

  RETURN json_build_object('liked', v_liked, 'like_count', v_count);
END;
$$;

-- Ensure grants remain in place after the replace
GRANT EXECUTE ON FUNCTION public.toggle_video_like(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.toggle_video_like(uuid) TO anon;
GRANT EXECUTE ON FUNCTION public.toggle_video_like(uuid) TO service_role;

NOTIFY pgrst, 'reload schema';

-- Fix: permission denied for function create_collab_event_from_video (6-arg engagement_type overload)
-- Root cause identified via live DB inspection:
--   1. create_collab_event_from_video(uuid, engagement_type, uuid, int, text, uuid) has no EXECUTE grant for 'authenticated'
--   2. trg_comments_to_collab() is not SECURITY DEFINER, so it runs as the caller and hits the grant wall
-- Fix: grant EXECUTE on the 6-arg overload AND re-create trg_comments_to_collab as SECURITY DEFINER.

-- 1. Grant EXECUTE on the actual 6-arg overload that the trigger calls
GRANT EXECUTE ON FUNCTION public.create_collab_event_from_video(
    uuid, 
    public.engagement_type, 
    uuid, 
    integer, 
    text, 
    uuid
) TO authenticated;

GRANT EXECUTE ON FUNCTION public.create_collab_event_from_video(
    uuid, 
    public.engagement_type, 
    uuid, 
    integer, 
    text, 
    uuid
) TO anon;

GRANT EXECUTE ON FUNCTION public.create_collab_event_from_video(
    uuid, 
    public.engagement_type, 
    uuid, 
    integer, 
    text, 
    uuid
) TO service_role;

-- 2. Re-create trg_comments_to_collab as SECURITY DEFINER so it runs with
--    owner privileges and never blocks a comment insertion.
CREATE OR REPLACE FUNCTION public.trg_comments_to_collab()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'auth', 'extensions', 'pg_temp'
AS $$
BEGIN
  -- Silently absorb any errors so comments are never blocked
  BEGIN
    PERFORM public.create_collab_event_from_video(
      NEW.video_id,
      'comment'::public.engagement_type,
      NEW.user_id,
      1,
      'organic',
      NEW.id
    );
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING '[CollabBridge] Comment event skipped for video %: %', NEW.video_id, SQLERRM;
  END;
  RETURN NEW;
END;
$$;

-- 3. Also grant execute on trg_comments_to_collab itself for completeness
GRANT EXECUTE ON FUNCTION public.trg_comments_to_collab() TO authenticated;
GRANT EXECUTE ON FUNCTION public.trg_comments_to_collab() TO service_role;

NOTIFY pgrst, 'reload schema';

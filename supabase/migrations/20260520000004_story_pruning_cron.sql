-- Enable the pg_cron extension if it's not already enabled
CREATE EXTENSION IF NOT EXISTS pg_cron WITH SCHEMA extensions;

-- Unschedule in case we are running this migration again
SELECT cron.unschedule('prune-old-stories');

-- Schedule a job to run at the top of every hour
-- It will delete any video marked as a story that is older than 24 hours
SELECT cron.schedule(
  'prune-old-stories',
  '0 * * * *',
  $$
    DELETE FROM public.videos
    WHERE is_story = true
      AND created_at < NOW() - INTERVAL '24 hours';
  $$
);

-- Note: In Supabase, deleting from public.videos will cascade delete 
-- related story_views, story_ai_summaries, etc. as long as those foreign keys are set to ON DELETE CASCADE.

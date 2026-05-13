-- Add Stories support to videos table
ALTER TABLE public.videos 
ADD COLUMN IF NOT EXISTS is_story boolean DEFAULT false,
ADD COLUMN IF NOT EXISTS expires_at timestamp with time zone;

-- Update existing videos to be non-stories
UPDATE public.videos SET is_story = false WHERE is_story IS NULL;

-- Function to clean up expired stories (can be run via pg_cron or manually)
CREATE OR REPLACE FUNCTION public.cleanup_expired_stories()
RETURNS void AS $$
BEGIN
    DELETE FROM public.videos 
    WHERE is_story = true 
    AND expires_at < now();
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

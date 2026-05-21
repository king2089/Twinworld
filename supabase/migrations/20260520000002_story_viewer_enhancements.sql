-- Add story context to direct messages
ALTER TABLE public.messages 
ADD COLUMN IF NOT EXISTS story_id UUID REFERENCES public.videos(id) ON DELETE SET NULL;

-- Add share tracking to videos (for stories and regular videos)
ALTER TABLE public.videos 
ADD COLUMN IF NOT EXISTS shares INTEGER DEFAULT 0;

-- Track whether a story was watched to completion
ALTER TABLE public.story_views 
ADD COLUMN IF NOT EXISTS completed BOOLEAN DEFAULT false;

-- Create a function to safely increment shares
CREATE OR REPLACE FUNCTION increment_story_shares(story_uuid UUID)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  UPDATE public.videos
  SET shares = COALESCE(shares, 0) + 1
  WHERE id = story_uuid;
END;
$$;

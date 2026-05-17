-- Add Story AI Earnings column to profiles
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS story_ai_earnings numeric DEFAULT 0;

-- Ensure authenticated users can update their own earnings (if not already handled by existing RLS)
-- Existing policies should already cover this if they are set up for the 'profiles' table.

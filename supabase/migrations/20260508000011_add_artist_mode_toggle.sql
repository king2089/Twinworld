-- Add artist_mode_active to profiles to track the current UI state
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS artist_mode_active BOOLEAN DEFAULT false;

-- Force refresh
NOTIFY pgrst, 'reload schema';

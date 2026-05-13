-- Add Artist Mode support to profiles
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS is_artist BOOLEAN DEFAULT false;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS artist_type TEXT; -- e.g. 'musician', 'producer', 'dj'
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS artist_bio TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS artist_verified BOOLEAN DEFAULT false;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS gender TEXT; -- 'male', 'female', 'other'

-- Add artist_account_type to profile_grid_videos or similar if needed, 
-- but for now let's focus on the profile fields.

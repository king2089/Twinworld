-- Add Languages to Profiles for Neural Translation Hub v2
ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS languages TEXT[] DEFAULT '{}';

-- Documentation
COMMENT ON COLUMN profiles.languages IS 'Array of languages the user speaks or prefers for translation synergy.';

-- Notify PostgREST to reload schema
NOTIFY pgrst, 'reload schema';

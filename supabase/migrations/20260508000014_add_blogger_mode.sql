-- Add blogger_mode_active column to profiles
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS blogger_mode_active boolean DEFAULT false;

-- Notify PostgREST to reload schema
NOTIFY pgrst, 'reload schema';

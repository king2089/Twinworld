-- Add Gamer configuration columns to profiles
ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS is_gamer boolean DEFAULT false,
ADD COLUMN IF NOT EXISTS gamer_mode_active boolean DEFAULT false;

-- Notify postgrest
NOTIFY pgrst, 'reload schema';

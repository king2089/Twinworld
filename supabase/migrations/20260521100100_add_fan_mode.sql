-- Add fan role to profiles
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS is_fan BOOLEAN DEFAULT false;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS fan_mode_active BOOLEAN DEFAULT false;

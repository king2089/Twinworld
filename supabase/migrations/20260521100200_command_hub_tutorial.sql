-- Add command_center_onboarded to profiles
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS command_center_onboarded BOOLEAN DEFAULT FALSE;

-- Notify schema reload
NOTIFY pgrst, 'reload schema';

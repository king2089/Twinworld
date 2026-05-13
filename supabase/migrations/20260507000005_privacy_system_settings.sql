-- Add system and privacy settings to profiles
ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS incognito_mode boolean DEFAULT false,
ADD COLUMN IF NOT EXISTS neural_guard_active boolean DEFAULT true,
ADD COLUMN IF NOT EXISTS haptic_intensity float DEFAULT 0.8,
ADD COLUMN IF NOT EXISTS auto_sync_enabled boolean DEFAULT true;

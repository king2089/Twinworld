-- --- NEURAL NOTIFICATION REGISTRY v2.8.5 ---
-- Adds push token support to the profiles manifest

ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS push_token TEXT,
ADD COLUMN IF NOT EXISTS notifications_enabled BOOLEAN DEFAULT false;

-- Index for faster manifestation during broadcasts
CREATE INDEX IF NOT EXISTS idx_profiles_push_token ON public.profiles(push_token) WHERE push_token IS NOT NULL;

-- Enable RLS for the new columns (inherited from profiles policy)
-- No additional policies needed if the existing 'Allow users to update own profile' policy exists.

NOTIFY pgrst, 'reload schema';

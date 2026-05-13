-- Clover 2.0: Neural Settings Expansion
-- Adds haptic protocols and experimental mode synchronization

ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS haptics_enabled BOOLEAN DEFAULT true,
ADD COLUMN IF NOT EXISTS haptic_intensity FLOAT DEFAULT 0.6,
ADD COLUMN IF NOT EXISTS haptic_achievements BOOLEAN DEFAULT true,
ADD COLUMN IF NOT EXISTS haptic_atmosphere BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS experimental_mode BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS neural_sync_level FLOAT DEFAULT 0.5;

-- Add metadata to messages for neural signal tracking
ALTER TABLE public.messages
ADD COLUMN IF NOT EXISTS metadata JSONB DEFAULT '{}';

-- Force global schema refresh
NOTIFY pgrst, 'reload schema';

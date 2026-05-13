-- Migration: Add camera resolution preference and log the Neural Quality Update
-- This migration enables the 4K, 8K, 10K, and 20K resolution selector and logs the update for the user.

-- 1. Add preferred_resolution to profiles with strict integrity
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS preferred_resolution TEXT;
ALTER TABLE public.profiles ALTER COLUMN preferred_resolution SET DEFAULT '4K';

-- Backfill existing profiles
UPDATE public.profiles SET preferred_resolution = '4K' WHERE preferred_resolution IS NULL;

-- Enforce constraints
ALTER TABLE public.profiles ALTER COLUMN preferred_resolution SET NOT NULL;
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS preferred_resolution_check;
ALTER TABLE public.profiles ADD CONSTRAINT preferred_resolution_check CHECK (preferred_resolution IN ('HD', '4K', '8K', '10K', '20K'));

-- 2. Add a comment to describe the new column
COMMENT ON COLUMN public.profiles.preferred_resolution IS 'The user preferred camera recording resolution (HD, 4K, 8K, 10K, 20K)';

-- 3. Update system_updates table structure
ALTER TABLE public.system_updates ADD COLUMN IF NOT EXISTS mandatory BOOLEAN DEFAULT true;

UPDATE public.system_updates SET is_new = false WHERE is_new = true;

INSERT INTO public.system_updates (version, title, description, icon, is_new, mandatory, created_at)
VALUES 
    ('2.6.0', 'Neural Camera v2.6.0', 'Ultra-high-resolution support (4K, 8K, 10K, 20K), Neural Core synchronization, and dimensional sync protocols.', 'camera-outline', false, true, now() - interval '2 hour'),
    ('2.6.1-patch1', 'Discovery Sync Fix', 'Resolved category filtering drift and optimized Trending Top card manifestation.', 'magnify-scan', false, true, now() - interval '1 hour'),
    ('2.6.2', 'Neural Quality v2.6.2', 'Unlocked 10K & 20K high-fidelity recording with real-time neural upscaling overlays and visceral haptic feedback.', 'camera-iris', false, true, now() - interval '30 minutes'),
    ('2.6.3', 'Hologram Core v2.6.3', 'Complete redesign of the Update Command Center with holographic synthesis and spatial feature manifests.', 'cube-outline', true, true, now())
ON CONFLICT (version) DO UPDATE SET is_new = EXCLUDED.is_new, description = EXCLUDED.description, mandatory = EXCLUDED.mandatory;

-- 4. Create latest_active_system_update view
DROP VIEW IF EXISTS public.latest_active_system_update;
CREATE VIEW public.latest_active_system_update AS
SELECT *
FROM public.system_updates
ORDER BY is_new DESC, created_at DESC
LIMIT 1;

-- 5. Implement get_ota_updates RPC for automated gating
CREATE OR REPLACE FUNCTION public.get_ota_updates(p_platform TEXT, p_current_version TEXT, p_device_id TEXT)
RETURNS SETOF public.system_updates AS $$
BEGIN
    RETURN QUERY
    SELECT *
    FROM public.system_updates
    WHERE version > p_current_version
    ORDER BY created_at DESC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 6. Notify postgrest to reload the schema cache
NOTIFY pgrst, 'reload schema';

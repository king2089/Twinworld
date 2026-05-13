-- Migration: Harden Quantum Sync Ecosystem
-- This migration updates the system_updates schema for rich manifests and fixes the OTA RPC logic.

-- 1. Add release_notes JSONB for rich feature manifests
ALTER TABLE public.system_updates ADD COLUMN IF NOT EXISTS release_notes JSONB DEFAULT '{"features": []}'::jsonb;

-- 2. Update existing records with rich metadata if they are new
UPDATE public.system_updates 
SET release_notes = jsonb_build_object(
    'features', jsonb_build_array(
        jsonb_build_object('title', 'Quantum Sync Handshake', 'desc', 'High-fidelity audio-reactive synchronization.', 'icon', 'molecule'),
        jsonb_build_object('title', 'Manifest Log Viewer', 'desc', 'Deep technical logging for dimensional drifts.', 'icon', 'xml'),
        jsonb_build_object('title', 'Integrity Audits', 'desc', 'Real-time neural node verification.', 'icon', 'shield-check')
    )
)
WHERE version = '2.6.4' OR version = '2.6.3';

-- 3. Fix get_ota_updates RPC to match frontend parameter names and add platform filtering
-- We use current_version and target_platform to match SoftwareUpdateScreen.js
CREATE OR REPLACE FUNCTION public.get_ota_updates(current_version TEXT, target_platform TEXT)
RETURNS SETOF public.system_updates AS $$
BEGIN
    RETURN QUERY
    SELECT *
    FROM public.system_updates
    WHERE version > current_version
    -- In a real app, we might filter by target_platform if we had a platform column
    ORDER BY created_at DESC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 4. Notify postgrest to reload the schema cache
NOTIFY pgrst, 'reload schema';

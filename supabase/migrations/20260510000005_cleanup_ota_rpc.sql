-- Migration: Cleanup OTA RPC Overloads
-- This migration drops the old version of get_ota_updates to ensure PostgREST uses the new 2-parameter version.

-- Drop the old 3-parameter version (p_platform, p_current_version, p_device_id)
DROP FUNCTION IF EXISTS public.get_ota_updates(TEXT, TEXT, TEXT);

-- Ensure the new 2-parameter version is defined (it was created in the previous migration)
-- but we'll redefine it here to be absolutely sure and clear the cache.
CREATE OR REPLACE FUNCTION public.get_ota_updates(current_version TEXT, target_platform TEXT)
RETURNS SETOF public.system_updates AS $$
BEGIN
    RETURN QUERY
    SELECT *
    FROM public.system_updates
    WHERE version > current_version
    ORDER BY created_at DESC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Notify postgrest to reload the schema cache
NOTIFY pgrst, 'reload schema';

-- TestFlight safety: never trap 2.9.8 testers on a mandatory OTA they cannot install yet.
-- Staging/development manifests stay optional; production rows above current store build are softened.

UPDATE public.system_updates
SET mandatory = false
WHERE branch IN ('staging', 'development')
  AND mandatory = true;

-- Production: optional updates only until store build catches up (adjust version when shipping 2.9.9+).
UPDATE public.system_updates
SET mandatory = false
WHERE branch = 'production'
  AND version IN ('2.9.9', '2.9.9-beta', '2.10.0', '2.10.0-dev');

NOTIFY pgrst, 'reload schema';

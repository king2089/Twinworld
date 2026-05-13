-- --- EMERGENCY REGISTRY RE-CALIBRATION v2.8.5 ---
-- Forcefully restoring permissions for core neural functions

-- 1. Schema Usage Parity
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL TABLES IN SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL FUNCTIONS IN SCHEMA public TO anon, authenticated, service_role;

-- 2. Target Function Execution Rights (Explicit Schema)
GRANT EXECUTE ON FUNCTION public.get_ota_updates TO authenticated, anon, service_role;
GRANT EXECUTE ON FUNCTION public.has_verified_mfa TO authenticated, anon, service_role;

-- 3. Reset Function Ownership (Ensures proper execution context)
ALTER FUNCTION public.get_ota_updates OWNER TO postgres;
ALTER FUNCTION public.has_verified_mfa OWNER TO postgres;

-- 4. Reload PostgREST Manifest
NOTIFY pgrst, 'reload schema';

-- 5. Diagnostic Log
INSERT INTO public.system_updates (version, changelog, published_at)
VALUES ('2.8.5-HOTFIX', 'Force-manifested security permissions for MFA and OTA functions.', NOW())
ON CONFLICT (version) DO NOTHING;

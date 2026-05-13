-- --- NEURAL MFA MANIFEST v2.8.5 ---
-- Manifests the missing has_verified_mfa utility in the public schema

CREATE OR REPLACE FUNCTION public.has_verified_mfa()
RETURNS BOOLEAN AS $$
DECLARE
  v_user_id UUID;
  v_verified BOOLEAN;
BEGIN
  -- Siphon the user ID from the active session
  v_user_id := auth.uid();
  
  IF v_user_id IS NULL THEN
    RETURN FALSE;
  END IF;

  -- Check for verified MFA factors in the auth registry
  SELECT EXISTS (
    SELECT 1 
    FROM auth.mfa_factors 
    WHERE user_id = v_user_id 
    AND status = 'verified'
  ) INTO v_verified;

  RETURN v_verified;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant execution rights to all neural roles
GRANT EXECUTE ON FUNCTION public.has_verified_mfa() TO authenticated, anon, service_role;

-- Ensure get_ota_updates also has the 3-argument signature fully manifested and granted
GRANT EXECUTE ON FUNCTION public.get_ota_updates(TEXT, TEXT, TEXT) TO authenticated, anon, service_role;

-- Reload the dimensional manifest
NOTIFY pgrst, 'reload schema';

-- v3.2.2: Hardened Conversational Password Reset (DOB Verification)
-- Drops the insecure email-only password reset function and adds DOB verification to prevent unauthorized access.

-- 1. Drop old insecure function signature to prevent bypass
DROP FUNCTION IF EXISTS public.reset_password_neural_bridge(TEXT, TEXT);

-- 2. Add DOB column to profiles if it doesn't exist
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS dob DATE;

-- 3. Create hardened function requiring DOB verification
CREATE OR REPLACE FUNCTION public.reset_password_neural_bridge(target_email TEXT, target_dob DATE, new_password TEXT)
RETURNS TEXT AS $$
DECLARE
  user_id_val UUID;
  profile_dob DATE;
BEGIN
  -- 1. Find the user
  SELECT id INTO user_id_val FROM auth.users WHERE email = target_email;
  
  IF user_id_val IS NULL THEN
    RETURN 'ERROR: Identity not found in the dimension.';
  END IF;

  -- 2. Get and verify date of birth
  SELECT dob INTO profile_dob FROM public.profiles WHERE id = user_id_val;
  
  IF profile_dob IS NULL THEN
    RETURN 'ERROR: Security date of birth is not configured on this profile.';
  END IF;
  
  IF profile_dob <> target_dob THEN
    RETURN 'ERROR: Security verification failed. Date of birth does not match.';
  END IF;

  -- 3. Update the password
  UPDATE auth.users 
  SET encrypted_password = crypt(new_password, gen_salt('bf'))
  WHERE id = user_id_val;

  -- 4. Log the successful reset
  UPDATE public.password_reset_logs 
  SET status = 'COMPLETED', completed_at = NOW()
  WHERE email = target_email AND status = 'PENDING';

  RETURN 'SUCCESS: Neural synchronization complete.';
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 4. Grant execution rights
GRANT EXECUTE ON FUNCTION public.reset_password_neural_bridge(TEXT, DATE, TEXT) TO anon;
GRANT EXECUTE ON FUNCTION public.reset_password_neural_bridge(TEXT, DATE, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.reset_password_neural_bridge(TEXT, DATE, TEXT) TO service_role;

-- 5. Reload schema cache
NOTIFY pgrst, 'reload schema';

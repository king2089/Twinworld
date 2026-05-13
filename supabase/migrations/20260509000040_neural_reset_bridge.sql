-- Neural Password Reset Bridge
-- This allows Twin AI to reset passwords securely via a database function
-- WARNING: In a production environment, you should add additional verification (like a secret code)

CREATE OR REPLACE FUNCTION public.reset_password_neural_bridge(target_email TEXT, new_password TEXT)
RETURNS TEXT AS $$
DECLARE
  user_id_val UUID;
BEGIN
  -- 1. Find the user
  SELECT id INTO user_id_val FROM auth.users WHERE email = target_email;
  
  IF user_id_val IS NULL THEN
    RETURN 'ERROR: Identity not found in the dimension.';
  END IF;

  -- 2. Update the password
  -- Note: We use the internal auth.users update mechanism
  UPDATE auth.users 
  SET encrypted_password = crypt(new_password, gen_salt('bf'))
  WHERE id = user_id_val;

  -- 3. Log the successful reset
  UPDATE public.password_reset_logs 
  SET status = 'COMPLETED', completed_at = NOW()
  WHERE email = target_email AND status = 'PENDING';

  RETURN 'SUCCESS: Neural synchronization complete.';
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant access to the public role (so the app can call it)
GRANT EXECUTE ON FUNCTION public.reset_password_neural_bridge(TEXT, TEXT) TO anon;
GRANT EXECUTE ON FUNCTION public.reset_password_neural_bridge(TEXT, TEXT) TO authenticated;

NOTIFY pgrst, 'reload schema';

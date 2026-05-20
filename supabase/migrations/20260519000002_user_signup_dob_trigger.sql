-- v3.2.3: Secure User Profile DOB Sync Trigger
-- Automatically extracts date of birth (dob) from auth metadata and registers it directly inside public.profiles.

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger AS $$
BEGIN
  INSERT INTO public.profiles (id, username, full_name, is_artist, dob, software_version)
  VALUES (
    new.id,
    COALESCE(new.raw_user_meta_data->>'username', 'user_' || substr(new.id::text, 1, 8)),
    COALESCE(new.raw_user_meta_data->>'full_name', 'User'),
    COALESCE((new.raw_user_meta_data->>'is_artist')::boolean, false),
    (new.raw_user_meta_data->>'dob')::date,
    '3.2.2'
  )
  ON CONFLICT (id) DO UPDATE SET
    dob = EXCLUDED.dob,
    username = COALESCE(EXCLUDED.username, public.profiles.username),
    full_name = COALESCE(EXCLUDED.full_name, public.profiles.full_name);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Recreate trigger atomically
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Force PostgREST cache reload
NOTIFY pgrst, 'reload schema';

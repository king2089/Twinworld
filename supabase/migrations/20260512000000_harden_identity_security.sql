-- --- HYPER-DIMENSIONAL SECURITY MANIFEST v2.8.5 ---
-- Resolves: RPC Permission Denied & Storage RLS Violations

-- 1. Grant Execution Rights to Neural Functions
GRANT EXECUTE ON FUNCTION public.get_ota_updates TO authenticated, anon;
GRANT EXECUTE ON FUNCTION public.has_verified_mfa TO authenticated, anon;

-- 2. Harden Avatars Storage Manifest
-- Ensure the bucket exists (idempotent)
INSERT INTO storage.buckets (id, name, public)
VALUES ('avatars', 'avatars', true)
ON CONFLICT (id) DO UPDATE SET public = true;

-- Enable RLS (if not already enabled)
ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;

-- 2a. Allow Public Access to view avatars
DROP POLICY IF EXISTS "Public Access" ON storage.objects;
CREATE POLICY "Public Access" ON storage.objects
FOR SELECT USING (bucket_id = 'avatars');

-- 2b. Allow Authenticated users to upload their own avatars
DROP POLICY IF EXISTS "User Avatar Upload" ON storage.objects;
CREATE POLICY "User Avatar Upload" ON storage.objects
FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'avatars' AND 
  (storage.foldername(name))[1] = auth.uid()::text
);

-- 2c. Allow Authenticated users to update/overwrite their own avatars
DROP POLICY IF EXISTS "User Avatar Update" ON storage.objects;
CREATE POLICY "User Avatar Update" ON storage.objects
FOR UPDATE TO authenticated
USING (
  bucket_id = 'avatars' AND 
  (storage.foldername(name))[1] = auth.uid()::text
);

-- 2d. Allow Authenticated users to delete their own avatars
DROP POLICY IF EXISTS "User Avatar Delete" ON storage.objects;
CREATE POLICY "User Avatar Delete" ON storage.objects
FOR DELETE TO authenticated
USING (
  bucket_id = 'avatars' AND 
  (storage.foldername(name))[1] = auth.uid()::text
);

-- 3. Synchronize Master Update View Permissions
GRANT SELECT ON public.current_app_update TO authenticated, anon;
GRANT SELECT ON public.system_updates TO authenticated, anon;

NOTIFY pgrst, 'reload schema';

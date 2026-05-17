-- STACK: Story AI Monetization & Storage Security Hardening

-- 1. DATABASE SCHEMA: Manifesting Story AI Earnings pool in Profiles
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS story_ai_earnings numeric DEFAULT 0;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS ad_manifest_count integer DEFAULT 0;

-- 2. STORAGE SECURITY: Manifesting strict path-safe policies for the 'videos' bucket
-- This ensures authenticated users can only manifest stories within their own UID-bound namespace.

-- Enable strict path-safe uploads for stories
DROP POLICY IF EXISTS "Allow authenticated uploads to own folder" ON storage.objects;
CREATE POLICY "Allow authenticated uploads to own folder"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'videos' AND
  (
    (storage.foldername(name))[1] = auth.uid()::text OR
    ((storage.foldername(name))[1] = 'stories' AND (storage.foldername(name))[2] = auth.uid()::text)
  )
);

-- Allow public resonance (read access) for all stories manifested in the videos bucket
DROP POLICY IF EXISTS "Allow public read access to stories" ON storage.objects;
CREATE POLICY "Allow public read access to stories"
ON storage.objects
FOR SELECT
TO public
USING (bucket_id = 'videos' AND (storage.foldername(name))[1] = 'stories');

-- 3. PERMISSIONS: Granting necessary permissions for the service role and authenticated users
GRANT SELECT, UPDATE ON public.profiles TO authenticated;
GRANT SELECT, UPDATE ON public.profiles TO service_role;

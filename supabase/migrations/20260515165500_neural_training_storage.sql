-- --- NEURAL TRAINING STORAGE MANIFEST v2.9.5 ---
-- Orchestrates the storage infrastructure for AI Self training data.

-- 1. Create the training_data bucket
INSERT INTO storage.buckets (id, name, public)
VALUES ('training_data', 'training_data', false)
ON CONFLICT (id) DO NOTHING;

-- 2. Allow Authenticated users to upload their training photos
DROP POLICY IF EXISTS "User Training Data Upload" ON storage.objects;
CREATE POLICY "User Training Data Upload" ON storage.objects
FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'training_data' AND 
  (storage.foldername(name))[1] = auth.uid()::text
);

-- 3. Allow users to read their own training data
DROP POLICY IF EXISTS "User Training Data Access" ON storage.objects;
CREATE POLICY "User Training Data Access" ON storage.objects
FOR SELECT TO authenticated
USING (
  bucket_id = 'training_data' AND 
  (storage.foldername(name))[1] = auth.uid()::text
);

-- 4. Allow the system/edge functions to access all training data for processing
-- (This assumes the edge function uses a service role or has specific bypasses)

NOTIFY pgrst, 'reload schema';

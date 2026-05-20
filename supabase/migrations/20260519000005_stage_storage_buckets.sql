-- v3.2.6: Next-Gen AI Stage (Sextant V3) storage configuration
-- Provisions CDN-backed storage buckets and security access controls for audio and renders.

-- 1. Register public storage buckets atomically
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES 
  ('stage-audio-vocals', 'stage-audio-vocals', true, 52428800, ARRAY['audio/mpeg', 'audio/wav', 'audio/ogg', 'audio/mp3']),
  ('stage-renders', 'stage-renders', true, 209715200, ARRAY['video/mp4', 'video/quicktime', 'video/webm'])
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- 2. Clean and define granular storage policies
DROP POLICY IF EXISTS "Authenticated users can upload voice assets" ON storage.objects;
CREATE POLICY "Authenticated users can upload voice assets"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'stage-audio-vocals');

DROP POLICY IF EXISTS "Public can view voice assets" ON storage.objects;
CREATE POLICY "Public can view voice assets"
  ON storage.objects
  FOR SELECT
  TO public
  USING (bucket_id = 'stage-audio-vocals');

DROP POLICY IF EXISTS "Authenticated users can upload renders" ON storage.objects;
CREATE POLICY "Authenticated users can upload renders"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'stage-renders');

DROP POLICY IF EXISTS "Public can view completed renders" ON storage.objects;
CREATE POLICY "Public can view completed renders"
  ON storage.objects
  FOR SELECT
  TO public
  USING (bucket_id = 'stage-renders');

DROP POLICY IF EXISTS "Users can delete own vocal objects" ON storage.objects;
CREATE POLICY "Users can delete own vocal objects"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (bucket_id = 'stage-audio-vocals' AND owner = auth.uid());

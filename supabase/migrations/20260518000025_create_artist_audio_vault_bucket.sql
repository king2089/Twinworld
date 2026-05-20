-- Provision high-performance Supabase storage bucket artist_audio_vault with 45MB file limit and MIME filters
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
    'artist_audio_vault',
    'artist_audio_vault',
    true,
    47185920, -- 45MB in bytes
    ARRAY['audio/mpeg', 'audio/mp3', 'audio/wav', 'audio/flac', 'audio/ogg', 'audio/x-m4a']
)
ON CONFLICT (id) DO UPDATE SET
    public = true,
    file_size_limit = 47185920,
    allowed_mime_types = ARRAY['audio/mpeg', 'audio/mp3', 'audio/wav', 'audio/flac', 'audio/ogg', 'audio/x-m4a'];

-- Drop existing storage policies if they exist to avoid duplication errors
DROP POLICY IF EXISTS "Public Read Access to artist_audio_vault" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated Upload to artist_audio_vault" ON storage.objects;
DROP POLICY IF EXISTS "Owner Delete and Update access" ON storage.objects;

-- Create secure policies for storage objects inside artist_audio_vault
CREATE POLICY "Public Read Access to artist_audio_vault"
ON storage.objects FOR SELECT
USING (bucket_id = 'artist_audio_vault');

CREATE POLICY "Authenticated Upload to artist_audio_vault"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'artist_audio_vault');

CREATE POLICY "Owner Delete and Update access"
ON storage.objects FOR ALL
TO authenticated
USING (bucket_id = 'artist_audio_vault' AND owner = auth.uid())
WITH CHECK (bucket_id = 'artist_audio_vault' AND owner = auth.uid());

-- Notify PGRST
NOTIFY pgrst, 'reload schema';

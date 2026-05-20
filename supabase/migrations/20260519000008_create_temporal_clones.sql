-- v3.2.9: Create temporal_clones table and Storage Bucket for KidMe temporal scans
CREATE TABLE IF NOT EXISTS public.temporal_clones (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
    target_age INTEGER NOT NULL CHECK (target_age >= 3 AND target_age <= 18),
    source_photo_url TEXT NOT NULL,
    vocal_pitch_multiplier NUMERIC(3,2) NOT NULL,
    skull_ratio NUMERIC(3,2) NOT NULL,
    generated_video_url TEXT,
    status TEXT DEFAULT 'completed' CHECK (status IN ('pending', 'processing', 'completed', 'failed')),
    created_at TIMESTAMP WITH time zone DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Enable RLS on public.temporal_clones
ALTER TABLE public.temporal_clones ENABLE ROW LEVEL SECURITY;

-- Select policy
DROP POLICY IF EXISTS "Users can view own temporal clones." ON public.temporal_clones;
CREATE POLICY "Users can view own temporal clones."
  ON public.temporal_clones
  FOR SELECT
  USING (auth.uid() = user_id);

-- Insert policy
DROP POLICY IF EXISTS "Users can insert own temporal clones." ON public.temporal_clones;
CREATE POLICY "Users can insert own temporal clones."
  ON public.temporal_clones
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- System bypass/update policy
DROP POLICY IF EXISTS "System can manage all temporal clones." ON public.temporal_clones;
CREATE POLICY "System can manage all temporal clones."
  ON public.temporal_clones
  FOR ALL
  USING (true);

-- Ensure temporal-scans storage bucket exists
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('temporal-scans', 'temporal-scans', true, 10485760, null)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Storage policies for temporal-scans
DROP POLICY IF EXISTS "Authenticated users can upload temporal scans" ON storage.objects;
CREATE POLICY "Authenticated users can upload temporal scans"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'temporal-scans');

DROP POLICY IF EXISTS "Public can view temporal scans" ON storage.objects;
CREATE POLICY "Public can view temporal scans"
  ON storage.objects
  FOR SELECT
  TO public
  USING (bucket_id = 'temporal-scans');

DROP POLICY IF EXISTS "Users can delete own temporal scan objects" ON storage.objects;
CREATE POLICY "Users can delete own temporal scan objects"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (bucket_id = 'temporal-scans' AND owner = auth.uid());

-- Reload schema
NOTIFY pgrst, 'reload schema';

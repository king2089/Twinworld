-- v3.2.5: Sextant V3 AI Casts Video Pipeline Schema
-- Creates public.ai_casts table and pipeline tracking mechanisms for Next-Gen Video Synthesis.

-- 1. Create status enum and main pipeline tracking table
CREATE TABLE IF NOT EXISTS public.ai_casts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  prompt TEXT NOT NULL,
  cast_members JSONB DEFAULT '[]'::jsonb,
  status TEXT CHECK (status IN ('pending', 'processing', 'rendering_audio', 'completed', 'failed')) DEFAULT 'pending',
  progress_percent INT DEFAULT 0 CHECK (progress_percent >= 0 AND progress_percent <= 100),
  video_url TEXT,
  error_message TEXT,
  is_viral BOOLEAN DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- 2. Enable Row-Level Security (RLS)
ALTER TABLE public.ai_casts ENABLE ROW LEVEL SECURITY;

-- 3. RLS Policies
DROP POLICY IF EXISTS "Users can read own AI casts." ON public.ai_casts;
CREATE POLICY "Users can read own AI casts."
  ON public.ai_casts
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert own AI casts." ON public.ai_casts;
CREATE POLICY "Users can insert own AI casts."
  ON public.ai_casts
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "System workers can manage all AI casts." ON public.ai_casts;
CREATE POLICY "System workers can manage all AI casts."
  ON public.ai_casts
  FOR ALL
  TO authenticated, service_role
  USING (true);

-- 4. Dynamic trigger to update updated_at timestamp
CREATE OR REPLACE FUNCTION public.update_ai_casts_timestamp()
RETURNS trigger AS $$
BEGIN
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS on_ai_casts_updated ON public.ai_casts;
CREATE TRIGGER on_ai_casts_updated
  BEFORE UPDATE ON public.ai_casts
  FOR EACH ROW EXECUTE FUNCTION public.update_ai_casts_timestamp();

-- 5. Force schema cache update
NOTIFY pgrst, 'reload schema';

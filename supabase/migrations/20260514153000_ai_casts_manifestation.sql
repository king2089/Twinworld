-- ─── AI CASTS MANIFESTATION [v2.9.5] ───
-- Database infrastructure for the Stage generation engine.

-- AI Casts Table
CREATE TABLE IF NOT EXISTS public.ai_casts (
    id UUID DEFAULT extensions.uuid_generate_v4() PRIMARY KEY,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    prompt TEXT NOT NULL,
    reference_image_url TEXT,
    video_url TEXT,
    status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'completed', 'failed')),
    cast_members JSONB DEFAULT '[]'::jsonb,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- RLS Hardening
ALTER TABLE public.ai_casts ENABLE ROW LEVEL SECURITY;

-- Policy: Creators can view their own casts
CREATE POLICY "Users can view their own ai casts"
ON public.ai_casts FOR SELECT
USING (auth.uid() = user_id);

-- Policy: Creators can manifest new casts
CREATE POLICY "Users can insert their own ai casts"
ON public.ai_casts FOR INSERT
WITH CHECK (auth.uid() = user_id);

-- Policy: Creators can delete their failed or old casts
CREATE POLICY "Users can delete their own ai casts"
ON public.ai_casts FOR DELETE
USING (auth.uid() = user_id);

-- Neural Sync Triggers
CREATE TRIGGER set_ai_casts_updated_at
BEFORE UPDATE ON public.ai_casts
FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- Enable Realtime for the Stage Engine
ALTER PUBLICATION supabase_realtime ADD TABLE public.ai_casts;

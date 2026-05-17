-- ─── AI SELVES MANIFESTATION [v2.9.5] ───
-- Database infrastructure for personal digital twins.

-- AI Selves Table
CREATE TABLE IF NOT EXISTS public.ai_selves (
    id UUID DEFAULT extensions.uuid_generate_v4() PRIMARY KEY,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    name TEXT NOT NULL,
    trigger_word TEXT NOT NULL,
    avatar_url TEXT,
    model_id TEXT, -- ID from generative cloud (e.g. Replicate/Seedance)
    status TEXT DEFAULT 'training' CHECK (status IN ('training', 'ready', 'failed')),
    config JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- RLS Hardening
ALTER TABLE public.ai_selves ENABLE ROW LEVEL SECURITY;

-- Policy: Creators can view their own digital twins
CREATE POLICY "Users can view their own ai selves"
ON public.ai_selves FOR SELECT
USING (auth.uid() = user_id);

-- Policy: Creators can manifest new digital twins
CREATE POLICY "Users can insert their own ai selves"
ON public.ai_selves FOR INSERT
WITH CHECK (auth.uid() = user_id);

-- Policy: Creators can delete their own digital twins
CREATE POLICY "Users can delete their own ai selves"
ON public.ai_selves FOR DELETE
USING (auth.uid() = user_id);

-- Neural Sync Triggers
CREATE TRIGGER set_ai_selves_updated_at
BEFORE UPDATE ON public.ai_selves
FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- Enable Realtime for the Identity Engine
ALTER PUBLICATION supabase_realtime ADD TABLE public.ai_selves;

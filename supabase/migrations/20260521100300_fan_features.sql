-- Add pinned track fields to profiles
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS pinned_track_id TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS pinned_track_name TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS pinned_track_artist TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS pinned_track_cover TEXT;

-- Create synergy_posts table
CREATE TABLE IF NOT EXISTS public.synergy_posts (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
    video_id UUID REFERENCES public.videos(id) ON DELETE CASCADE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(user_id, video_id)
);

-- Enable RLS
ALTER TABLE public.synergy_posts ENABLE ROW LEVEL SECURITY;

-- Policies (idempotent for repair / re-push)
DROP POLICY IF EXISTS "Public profiles can read synergy posts" ON public.synergy_posts;
CREATE POLICY "Public profiles can read synergy posts"
    ON public.synergy_posts FOR SELECT
    USING (true);

DROP POLICY IF EXISTS "Users can insert their own synergy posts" ON public.synergy_posts;
CREATE POLICY "Users can insert their own synergy posts"
    ON public.synergy_posts FOR INSERT
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete their own synergy posts" ON public.synergy_posts;
CREATE POLICY "Users can delete their own synergy posts"
    ON public.synergy_posts FOR DELETE
    USING (auth.uid() = user_id);

-- Optional: Recreate schema cache for PostgREST
NOTIFY pgrst, 'reload schema';

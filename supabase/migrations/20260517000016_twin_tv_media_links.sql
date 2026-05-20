-- Create the twin_tv_media_links table
CREATE TABLE IF NOT EXISTS public.twin_tv_media_links (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tmdb_id INTEGER NOT NULL UNIQUE,
    media_type VARCHAR(20) NOT NULL CHECK (media_type IN ('movie', 'show')),
    stream_url TEXT NOT NULL,
    is_free BOOLEAN DEFAULT TRUE,
    provider_fallback_url TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Enable Row Level Security (RLS)
ALTER TABLE public.twin_tv_media_links ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if any
DROP POLICY IF EXISTS "Allow public read access to media links" ON public.twin_tv_media_links;
DROP POLICY IF EXISTS "Allow admin all access to media links" ON public.twin_tv_media_links;

-- Create policies
CREATE POLICY "Allow public read access to media links" ON public.twin_tv_media_links
    FOR SELECT USING (true);

CREATE POLICY "Allow admin all access to media links" ON public.twin_tv_media_links
    FOR ALL USING (true);

-- Grant select permission to all users
GRANT SELECT ON public.twin_tv_media_links TO anon, authenticated, service_role;
GRANT ALL ON public.twin_tv_media_links TO service_role;

-- Seed with some popular test TMDB IDs matching real streaming URLs!
-- Mapped Star Wars (11) and Avengers (24428) to high-fidelity test streams
INSERT INTO public.twin_tv_media_links (tmdb_id, media_type, stream_url, is_free, provider_fallback_url)
VALUES 
(11, 'movie', 'https://demo.unified-streaming.com/k8s/features/stable/video/tears-of-steel/tears-of-steel.ism/.m3u8', true, 'https://www.netflix.com/title/70186212'),
(24428, 'movie', 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4', true, 'https://www.disneyplus.com')
ON CONFLICT (tmdb_id) DO NOTHING;

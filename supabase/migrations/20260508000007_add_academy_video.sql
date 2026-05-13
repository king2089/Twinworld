-- Ensure the creator_academy_videos table exists and add the new HeyGen video
CREATE TABLE IF NOT EXISTS public.creator_academy_videos (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    title text NOT NULL,
    description text,
    video_url text NOT NULL,
    duration text,
    difficulty text,
    icon text,
    color text,
    created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- RLS
ALTER TABLE public.creator_academy_videos ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Academy videos are viewable by everyone" ON public.creator_academy_videos FOR SELECT USING (true);

-- Insert the new Neural Guide video
INSERT INTO public.creator_academy_videos (title, description, video_url, duration, difficulty, icon, color)
VALUES (
    'The Future of Learning', 
    'A neural guide to how generative AI and spatial computing are reshaping the educational landscape of the Twin World.', 
    'https://app.heygen.com/embeds/b6dca0d243da41f1835c9175207c4b28', 
    '5 min', 
    'Beginner', 
    'sparkles-outline', 
    '#00CCFF'
)
ON CONFLICT DO NOTHING;

-- Force refresh
NOTIFY pgrst, 'reload schema';

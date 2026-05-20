-- Create cloud_gaming_rig_links database table
CREATE TABLE IF NOT EXISTS public.cloud_gaming_rig_links (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    game_id VARCHAR(50) UNIQUE NOT NULL,
    title VARCHAR(255) NOT NULL,
    genre VARCHAR(50) NOT NULL,
    genre_label VARCHAR(100) NOT NULL,
    rating VARCHAR(10) DEFAULT '9.0',
    latency VARCHAR(20) DEFAULT '15ms',
    fps VARCHAR(10) DEFAULT '60',
    controller VARCHAR(100) DEFAULT 'XBOX & PS5',
    description TEXT,
    thumbnail_url TEXT,
    media_url TEXT NOT NULL,
    release_date VARCHAR(10) DEFAULT '2026',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Enable Row Level Security (RLS) to protect integrity
ALTER TABLE public.cloud_gaming_rig_links ENABLE ROW LEVEL SECURITY;

-- Public READ access policy
DROP POLICY IF EXISTS "Allow public read access to cloud_gaming_rig_links" ON public.cloud_gaming_rig_links;
CREATE POLICY "Allow public read access to cloud_gaming_rig_links"
ON public.cloud_gaming_rig_links
FOR SELECT
TO public
USING (true);

-- Authenticated WRITE/UPSERT access policy for administrators
DROP POLICY IF EXISTS "Allow admin write access to cloud_gaming_rig_links" ON public.cloud_gaming_rig_links;
CREATE POLICY "Allow admin write access to cloud_gaming_rig_links"
ON public.cloud_gaming_rig_links
FOR ALL
TO authenticated
USING (true)
WITH CHECK (true);

-- Seed with Cyberpunk 2077 Rig
INSERT INTO public.cloud_gaming_rig_links (game_id, title, genre, genre_label, rating, latency, fps, controller, description, thumbnail_url, media_url, release_date)
VALUES 
('g1', 'CYBERPUNK 2077', 'action', 'RPG & ACTION', '9.8', '8ms', '120', 'XBOX & PS5', 'Conquer the neon-drenched streets of Night City as a mercenary outlaw with cybernetic implants. Experience next-gen ray tracing and absolute low-latency play.', 'https://images.unsplash.com/photo-1607604276583-eef5d076aa5f?q=80&w=800', 'https://demo.unified-streaming.com/k8s/features/stable/video/tears-of-steel/tears-of-steel.ism/.m3u8', '2020')
ON CONFLICT (game_id) DO UPDATE SET
  title = EXCLUDED.title,
  genre = EXCLUDED.genre,
  genre_label = EXCLUDED.genre_label,
  rating = EXCLUDED.rating,
  latency = EXCLUDED.latency,
  fps = EXCLUDED.fps,
  controller = EXCLUDED.controller,
  description = EXCLUDED.description,
  thumbnail_url = EXCLUDED.thumbnail_url,
  media_url = EXCLUDED.media_url,
  release_date = EXCLUDED.release_date;

-- Seed with Elden Ring Rig
INSERT INTO public.cloud_gaming_rig_links (game_id, title, genre, genre_label, rating, latency, fps, controller, description, thumbnail_url, media_url, release_date)
VALUES 
('g2', 'ELDEN RING', 'action', 'DARK FANTASY RPG', '9.9', '11ms', '60', 'TOUCH & XBOX', 'Rise, Tarnished, and be guided by grace to brandish the power of the Elden Ring and become an Elden Lord in the Lands Between.', 'https://images.unsplash.com/photo-1618336753974-aae8e04506aa?q=80&w=800', 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4', '2022')
ON CONFLICT (game_id) DO UPDATE SET
  title = EXCLUDED.title,
  genre = EXCLUDED.genre,
  genre_label = EXCLUDED.genre_label,
  rating = EXCLUDED.rating,
  latency = EXCLUDED.latency,
  fps = EXCLUDED.fps,
  controller = EXCLUDED.controller,
  description = EXCLUDED.description,
  thumbnail_url = EXCLUDED.thumbnail_url,
  media_url = EXCLUDED.media_url,
  release_date = EXCLUDED.release_date;

-- Seed with The Witcher 3 Rig
INSERT INTO public.cloud_gaming_rig_links (game_id, title, genre, genre_label, rating, latency, fps, controller, description, thumbnail_url, media_url, release_date)
VALUES 
('g3', 'THE WITCHER 3: WILD HUNT', 'action', 'FANTASY ACTION', '9.8', '9ms', '60', 'XBOX & PS5', 'Play as Geralt of Rivia, a professional monster slayer for hire, in a visually stunning open-world RPG packed with choices.', 'https://images.unsplash.com/photo-1509198397868-475647b2a1e5?q=80&w=800', 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4', '2015')
ON CONFLICT (game_id) DO UPDATE SET
  title = EXCLUDED.title,
  genre = EXCLUDED.genre,
  genre_label = EXCLUDED.genre_label,
  rating = EXCLUDED.rating,
  latency = EXCLUDED.latency,
  fps = EXCLUDED.fps,
  controller = EXCLUDED.controller,
  description = EXCLUDED.description,
  thumbnail_url = EXCLUDED.thumbnail_url,
  media_url = EXCLUDED.media_url,
  release_date = EXCLUDED.release_date;

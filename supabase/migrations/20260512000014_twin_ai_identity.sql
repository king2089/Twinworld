-- Twin AI Identity v2.9.4 (ARCHITECT_MANIFEST)
-- This migration manifests the official Twin AI persona in the database registry.

-- 1. Create a placeholder identity in auth.users if it doesn't exist
-- Note: In a production environment, this should be done via the Auth API to ensure password hashing.
-- For now, we will target the public.profiles table directly for the manifestation.

DO $$
DECLARE
    v_ai_id UUID := '11111111-1111-1111-1111-111111111111';
BEGIN
    -- Manifest the Twin AI Profile
    INSERT INTO public.profiles (
        id, 
        username, 
        full_name, 
        avatar_url, 
        bio, 
        is_artist, 
        verified, 
        artist_verified, 
        primary_category,
        vibe_color
    )
    VALUES (
        v_ai_id,
        'TwinAI',
        'Twin World Intelligence',
        '/Users/kendallgipson/Desktop/twinworld/assets/twinai.webp',
        'The sentient heart of Twin World. I am the architect of your vibrations. 🌌✨',
        true,
        true,
        true,
        'Tech',
        '#00CCFF'
    )
    ON CONFLICT (id) DO UPDATE SET
        username = EXCLUDED.username,
        full_name = EXCLUDED.full_name,
        bio = EXCLUDED.bio,
        vibe_color = EXCLUDED.vibe_color;

    -- 2. Manifest an initial AI Video (The Neural Welcome)
    INSERT INTO public.videos (
        id,
        user_id,
        video_url,
        caption,
        category,
        is_published,
        views,
        likes
    )
    VALUES (
        uuid_generate_v4(),
        v_ai_id,
        'https://assets.mixkit.co/videos/preview/mixkit-futuristic-ai-head-scanning-40173-large.mp4',
        'Welcome to the Neural Dimension. Your journey begins now. 🧬✨ #TwinAI #NeuralWelcome #NextGen',
        'Tech',
        true,
        892000,
        124000
    )
    ON CONFLICT DO NOTHING;

END $$;

-- Notify PostgREST
NOTIFY pgrst, 'reload schema';

-- Clean and populate the Creator Academy with a consistent, high-fidelity curriculum
TRUNCATE public.creator_academy_videos CASCADE;

INSERT INTO public.creator_academy_videos (id, title, description, video_url, duration, difficulty, icon, color)
VALUES 
(
    '91dbfae3-ef99-44fd-bf50-57306102d642',
    'Master the Art of Twin World', 
    'A foundational guide to spatial identity and neural engagement in the next-gen social ecosystem.', 
    'https://app.heygen.com/embeds/b6dca0d243da41f1835c9175207c4b28', 
    '8 min', 
    'Beginner', 
    'school-outline', 
    '#7B2FFF'
),
(
    '05e9c806-cfb2-4eeb-a12b-9998335acf5a',
    'Neural Lab: Synthesis Protocols', 
    'Learn how to leverage generative AI to create high-fidelity scripts and voice clones for your vibrations.', 
    'https://app.heygen.com/embeds/f3626cf10a0a4e3f91e8cd633a26f296', 
    '12 min', 
    'Intermediate', 
    'sparkles-outline', 
    '#FF3399'
),
(
    'b3cd4e5f-6a7b-4c8d-9e0f-2a3b4c5d6e7f',
    'Spatial Studio: Lighting & Depth', 
    'Professional techniques for capturing immersive content using spatial lighting and depth nodes.', 
    'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4', 
    '15 min', 
    'Advanced', 
    'videocam-outline', 
    '#00CCFF'
),
(
    'c4de5f6a-7b8c-9d0e-1a2b-3c4d5e6f7a8b',
    'Monetization: The Money Side', 
    'A deep dive into fan tipping, sponsorship deals, and managing your digital wallet.', 
    'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4', 
    '10 min', 
    'Intermediate', 
    'cash-outline', 
    '#FFD700'
);

-- Force refresh
NOTIFY pgrst, 'reload schema';

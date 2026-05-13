-- Update the Neural Lab module with the new high-fidelity HeyGen video
UPDATE public.creator_academy_videos
SET video_url = 'https://app.heygen.com/embeds/f3626cf10a0a4e3f91e8cd633a26f296'
WHERE id = '05e9c806-cfb2-4eeb-a12b-9998335acf5a';

-- Force refresh
NOTIFY pgrst, 'reload schema';

-- Fix the video URL for the Neural Lab module to use the direct video page
UPDATE public.creator_academy_videos
SET video_url = 'https://app.heygen.com/videos/neural-lab-synthesis-protocols-f3626cf10a0a4e3f91e8cd633a26f296'
WHERE id = '05e9c806-cfb2-4eeb-a12b-9998335acf5a';

-- Force refresh
NOTIFY pgrst, 'reload schema';

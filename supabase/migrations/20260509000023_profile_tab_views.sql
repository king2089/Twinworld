-- PostgreSQL Views for Profile Tabs Data Access
-- These views simplify querying for the various profile tabs (Liked, Saved, Private)

-- 1. View for Liked Videos (Used for the 'Likes' tab)
CREATE OR REPLACE VIEW public.user_liked_videos AS
SELECT 
    l.user_id AS liker_id,
    l.created_at AS liked_at,
    v.*
FROM public.likes l
JOIN public.videos v ON l.video_id = v.id;

-- 2. View for Saved/Bookmarked Videos (Used for the 'Saves' tab)
CREATE OR REPLACE VIEW public.user_saved_videos AS
SELECT 
    b.user_id AS saver_id,
    b.created_at AS saved_at,
    v.*
FROM public.bookmarks b
JOIN public.videos v ON b.video_id = v.id;

-- 3. View for Private Videos (Used for the 'Private' tab)
CREATE OR REPLACE VIEW public.user_private_videos AS
SELECT *
FROM public.videos
WHERE visibility = 'private'; -- assuming visibility column exists, or adjust as needed

-- Grant access to authenticated users
GRANT SELECT ON public.user_liked_videos TO authenticated;
GRANT SELECT ON public.user_saved_videos TO authenticated;
GRANT SELECT ON public.user_private_videos TO authenticated;

-- Notify PostgREST to reload the schema cache so the views are instantly available
NOTIFY pgrst, 'reload schema';

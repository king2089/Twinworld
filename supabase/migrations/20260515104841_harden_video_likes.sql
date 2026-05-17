-- Harden Video Likes Engagement Pipeline
-- This migration resolves redundant indexes and potential double-firing triggers 
-- reported during the Phase 4 manifestation.

-- 1. Redundancy Purge: Remove non-unique index if unique one exists
-- The user noted idx_video_likes_video_user is redundant with ux_video_likes_video_user.
DROP INDEX IF EXISTS public.idx_video_likes_video_user;

-- 2. Trigger Synchronization: Resolve double-count side effects
-- Both trg_update_video_likes_count and trg_video_likes_count_insdel fire on INSERT/DELETE.
-- We will consolidate into a single robust trigger.

-- Drop the redundant one
DROP TRIGGER IF EXISTS trg_video_likes_count_insdel ON public.video_likes;

-- Ensure the remaining trigger function is hardened against race conditions
CREATE OR REPLACE FUNCTION public.fn_update_video_likes_count()
RETURNS TRIGGER AS $$
BEGIN
    IF (TG_OP = 'INSERT') THEN
        UPDATE public.videos 
        SET likes = likes + 1,
            like_count = like_count + 1
        WHERE id = NEW.video_id;
    ELSIF (TG_OP = 'DELETE') THEN
        UPDATE public.videos 
        SET likes = GREATEST(0, likes - 1),
            like_count = GREATEST(0, like_count - 1)
        WHERE id = OLD.video_id;
    END IF;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Re-bind the consolidated trigger if it doesn't exist or was updated
-- We use 'trg_update_video_likes_count' as the primary manifest.
DROP TRIGGER IF EXISTS trg_update_video_likes_count ON public.video_likes;
CREATE TRIGGER trg_update_video_likes_count
AFTER INSERT OR DELETE ON public.video_likes
FOR EACH ROW EXECUTE FUNCTION public.fn_update_video_likes_count();

-- 3. Index Optimization: Ensure querying by user_id is also high-performance
-- If video_likes_user_video_uniq (user_id, video_id) exists, we are good for user-based lookups.
-- If ux_video_likes_video_user (video_id, user_id) exists, we are good for video-based lookups.
-- This combination is optimal for both query patterns.

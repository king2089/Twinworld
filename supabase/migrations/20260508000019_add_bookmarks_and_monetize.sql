-- Add Bookmarks and Monetize
-- 1. Create Bookmarks table if not exists
CREATE TABLE IF NOT EXISTS public.bookmarks (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
    video_id uuid REFERENCES public.videos(id) ON DELETE CASCADE,
    created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
    UNIQUE(user_id, video_id)
);

-- 2. Add total_bookmarks to blogger_stats
ALTER TABLE public.blogger_stats ADD COLUMN IF NOT EXISTS total_bookmarks bigint DEFAULT 0;

-- 3. Update collab_rate_config to include bookmark
INSERT INTO public.collab_rate_config (event_type, amount_per_unit) VALUES
('bookmark', 0.2000)
ON CONFLICT (event_type) DO UPDATE SET amount_per_unit = EXCLUDED.amount_per_unit;

-- 4. Update sync_engagement_to_blogger_stats function
CREATE OR REPLACE FUNCTION sync_engagement_to_blogger_stats()
RETURNS TRIGGER AS $$
DECLARE
    v_creator_id uuid;
    v_follower_count bigint;
    v_multiplier decimal(5,2);
    v_amount decimal(10,4);
    v_stat_type text;
BEGIN
    -- Determine creator ID and stat type
    IF TG_TABLE_NAME = 'videos' THEN
        v_creator_id := NEW.user_id;
        v_stat_type := 'views';
        -- Only sync if views increased
        IF NEW.views <= OLD.views THEN RETURN NEW; END IF;
    ELSIF TG_TABLE_NAME = 'likes' THEN
        SELECT user_id INTO v_creator_id FROM public.videos WHERE id = NEW.video_id;
        v_stat_type := 'likes';
    ELSIF TG_TABLE_NAME = 'comments' THEN
        SELECT user_id INTO v_creator_id FROM public.videos WHERE id = NEW.video_id;
        v_stat_type := 'comments';
    ELSIF TG_TABLE_NAME = 'bookmarks' THEN
        SELECT user_id INTO v_creator_id FROM public.videos WHERE id = NEW.video_id;
        v_stat_type := 'bookmarks';
    END IF;

    IF v_creator_id IS NULL THEN RETURN NEW; END IF;

    -- Fetch follower count for multiplier
    SELECT follower_count INTO v_follower_count FROM public.profiles WHERE id = v_creator_id;
    
    -- Multiplier logic: 1% (0.01) until 5000 followers, then 100% (1.00)
    IF v_follower_count < 5000 THEN
        v_multiplier := 0.01;
    ELSE
        v_multiplier := 1.00;
    END IF;

    -- Standard rates
    CASE v_stat_type
        WHEN 'views' THEN v_amount := 0.01 * v_multiplier;
        WHEN 'likes' THEN v_amount := 0.05 * v_multiplier;
        WHEN 'comments' THEN v_amount := 0.10 * v_multiplier;
        WHEN 'bookmarks' THEN v_amount := 0.20 * v_multiplier;
        ELSE v_amount := 0;
    END CASE;

    -- Increment stats and balance
    INSERT INTO public.blogger_stats (user_id, total_views, total_likes, total_comments, total_bookmarks, current_balance)
    VALUES (v_creator_id, 
            CASE WHEN v_stat_type = 'views' THEN 1 ELSE 0 END,
            CASE WHEN v_stat_type = 'likes' THEN 1 ELSE 0 END,
            CASE WHEN v_stat_type = 'comments' THEN 1 ELSE 0 END,
            CASE WHEN v_stat_type = 'bookmarks' THEN 1 ELSE 0 END,
            v_amount)
    ON CONFLICT (user_id) DO UPDATE SET
        total_views = blogger_stats.total_views + (CASE WHEN v_stat_type = 'views' THEN 1 ELSE 0 END),
        total_likes = blogger_stats.total_likes + (CASE WHEN v_stat_type = 'likes' THEN 1 ELSE 0 END),
        total_comments = blogger_stats.total_comments + (CASE WHEN v_stat_type = 'comments' THEN 1 ELSE 0 END),
        total_bookmarks = blogger_stats.total_bookmarks + (CASE WHEN v_stat_type = 'bookmarks' THEN 1 ELSE 0 END),
        current_balance = blogger_stats.current_balance + v_amount,
        updated_at = now();

    -- Bridge to Collab Payouts if it's a collab video
    -- Check if video_id exists in any collab_project's engagement (indirect check)
    -- Actually, we can check if the video creator is in any collab project.
    -- But better: insert into collab_engagement_events directly.
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 7. Bridge Videos to Collab Projects
ALTER TABLE public.videos ADD COLUMN IF NOT EXISTS collab_project_id uuid REFERENCES public.collab_projects(id) ON DELETE SET NULL;

-- 8. Finalize sync function with Collab Bridge
CREATE OR REPLACE FUNCTION sync_engagement_to_blogger_stats()
RETURNS TRIGGER AS $$
DECLARE
    v_creator_id uuid;
    v_follower_count bigint;
    v_multiplier decimal(5,2);
    v_amount decimal(10,4);
    v_stat_type text;
    v_video_id uuid;
    v_project_id uuid;
    v_collab_amount decimal(10,4);
BEGIN
    -- Identify the video and stat type
    IF TG_TABLE_NAME = 'videos' THEN
        v_video_id := NEW.id;
        v_creator_id := NEW.user_id;
        v_stat_type := 'views';
        IF NEW.views <= OLD.views THEN RETURN NEW; END IF;
    ELSIF TG_TABLE_NAME = 'likes' THEN
        v_video_id := NEW.video_id;
        v_stat_type := 'likes';
    ELSIF TG_TABLE_NAME = 'comments' THEN
        v_video_id := NEW.video_id;
        v_stat_type := 'comments';
    ELSIF TG_TABLE_NAME = 'bookmarks' THEN
        v_video_id := NEW.video_id;
        v_stat_type := 'bookmarks';
    END IF;

    -- Fetch creator and project context
    SELECT user_id, collab_project_id INTO v_creator_id, v_project_id 
    FROM public.videos WHERE id = v_video_id;

    IF v_creator_id IS NULL THEN RETURN NEW; END IF;

    -- Fetch multiplier
    SELECT follower_count INTO v_follower_count FROM public.profiles WHERE id = v_creator_id;
    v_multiplier := CASE WHEN v_follower_count < 5000 THEN 0.01 ELSE 1.00 END;

    -- Standard rates
    CASE v_stat_type
        WHEN 'views' THEN v_amount := 0.01 * v_multiplier;
        WHEN 'likes' THEN v_amount := 0.05 * v_multiplier;
        WHEN 'comments' THEN v_amount := 0.10 * v_multiplier;
        WHEN 'bookmarks' THEN v_amount := 0.20 * v_multiplier;
        ELSE v_amount := 0;
    END CASE;

    -- Update Blogger Stats
    INSERT INTO public.blogger_stats (user_id, total_views, total_likes, total_comments, total_bookmarks, current_balance)
    VALUES (v_creator_id, 
            CASE WHEN v_stat_type = 'views' THEN 1 ELSE 0 END,
            CASE WHEN v_stat_type = 'likes' THEN 1 ELSE 0 END,
            CASE WHEN v_stat_type = 'comments' THEN 1 ELSE 0 END,
            CASE WHEN v_stat_type = 'bookmarks' THEN 1 ELSE 0 END,
            v_amount)
    ON CONFLICT (user_id) DO UPDATE SET
        total_views = blogger_stats.total_views + (CASE WHEN v_stat_type = 'views' THEN 1 ELSE 0 END),
        total_likes = blogger_stats.total_likes + (CASE WHEN v_stat_type = 'likes' THEN 1 ELSE 0 END),
        total_comments = blogger_stats.total_comments + (CASE WHEN v_stat_type = 'comments' THEN 1 ELSE 0 END),
        total_bookmarks = blogger_stats.total_bookmarks + (CASE WHEN v_stat_type = 'bookmarks' THEN 1 ELSE 0 END),
        current_balance = blogger_stats.current_balance + v_amount,
        updated_at = now();

    -- COLLAB BRIDGE: If this video is part of a project, log the engagement for payout split
    IF v_project_id IS NOT NULL THEN
        -- Fetch rate from collab_rate_config
        SELECT amount_per_unit INTO v_collab_amount 
        FROM public.collab_rate_config 
        WHERE event_type = (CASE WHEN v_stat_type = 'bookmarks' THEN 'bookmark' 
                                 WHEN v_stat_type = 'views' THEN 'view'
                                 WHEN v_stat_type = 'likes' THEN 'like'
                                 WHEN v_stat_type = 'comments' THEN 'comment' END);

        INSERT INTO public.collab_engagement_events (project_id, video_id, event_type, amount)
        VALUES (v_project_id, v_video_id, 
                CASE WHEN v_stat_type = 'views' THEN 'view'
                     WHEN v_stat_type = 'likes' THEN 'like'
                     WHEN v_stat_type = 'comments' THEN 'comment'
                     WHEN v_stat_type = 'bookmarks' THEN 'bookmark' END,
                COALESCE(v_collab_amount, 0));
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 9. Add Triggers
DROP TRIGGER IF EXISTS on_video_view_sync ON public.videos;
CREATE TRIGGER on_video_view_sync
AFTER UPDATE OF views ON public.videos
FOR EACH ROW EXECUTE FUNCTION sync_engagement_to_blogger_stats();

DROP TRIGGER IF EXISTS on_video_like_sync ON public.likes;
CREATE TRIGGER on_video_like_sync
AFTER INSERT ON public.likes
FOR EACH ROW EXECUTE FUNCTION sync_engagement_to_blogger_stats();

DROP TRIGGER IF EXISTS on_video_comment_sync ON public.comments;
CREATE TRIGGER on_video_comment_sync
AFTER INSERT ON public.comments
FOR EACH ROW EXECUTE FUNCTION sync_engagement_to_blogger_stats();

DROP TRIGGER IF EXISTS on_video_bookmark_sync ON public.bookmarks;
CREATE TRIGGER on_video_bookmark_sync
AFTER INSERT ON public.bookmarks
FOR EACH ROW EXECUTE FUNCTION sync_engagement_to_blogger_stats();

-- 10. Update Payout Split Logic to handle more event types
ALTER TABLE public.collab_engagement_events DROP CONSTRAINT IF EXISTS collab_engagement_events_event_type_check;
ALTER TABLE public.collab_engagement_events ADD CONSTRAINT collab_engagement_events_event_type_check 
CHECK (event_type IN ('view', 'like', 'comment', 'boost', 'bookmark'));

-- RLS for Bookmarks
ALTER TABLE public.bookmarks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can create their own bookmarks" ON public.bookmarks FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can view their own bookmarks" ON public.bookmarks FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can delete their own bookmarks" ON public.bookmarks FOR DELETE USING (auth.uid() = user_id);

NOTIFY pgrst, 'reload schema';

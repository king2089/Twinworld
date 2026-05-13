-- Function to auto-sync engagement to blogger stats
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
        ELSE v_amount := 0;
    END CASE;

    -- Increment stats and balance
    INSERT INTO public.blogger_stats (user_id, total_views, total_likes, total_comments, current_balance)
    VALUES (v_creator_id, 
            CASE WHEN v_stat_type = 'views' THEN 1 ELSE 0 END,
            CASE WHEN v_stat_type = 'likes' THEN 1 ELSE 0 END,
            CASE WHEN v_stat_type = 'comments' THEN 1 ELSE 0 END,
            v_amount)
    ON CONFLICT (user_id) DO UPDATE SET
        total_views = blogger_stats.total_views + (CASE WHEN v_stat_type = 'views' THEN 1 ELSE 0 END),
        total_likes = blogger_stats.total_likes + (CASE WHEN v_stat_type = 'likes' THEN 1 ELSE 0 END),
        total_comments = blogger_stats.total_comments + (CASE WHEN v_stat_type = 'comments' THEN 1 ELSE 0 END),
        current_balance = blogger_stats.current_balance + v_amount,
        updated_at = now();

    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Triggers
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

-- Notify PostgREST
NOTIFY pgrst, 'reload schema';

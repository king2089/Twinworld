-- 1. Create a function to handle video engagement notifications (Likes, Comments, Shares)
CREATE OR REPLACE FUNCTION public.handle_video_engagement_notification()
RETURNS TRIGGER AS $$
DECLARE
    v_video_owner_id uuid;
    v_video_caption text;
    v_type text;
    v_message text;
    v_actor_username text;
BEGIN
    -- Resolve the video owner and caption
    SELECT user_id, caption INTO v_video_owner_id, v_video_caption
    FROM public.videos
    WHERE id = NEW.video_id;

    -- Exit if owner not found or if the actor is the owner (no need to notify self)
    IF v_video_owner_id IS NULL OR v_video_owner_id = NEW.user_id THEN
        RETURN NEW;
    END IF;

    -- Resolve actor username
    SELECT username INTO v_actor_username
    FROM public.profiles
    WHERE id = NEW.user_id;

    -- Set notification type and message based on the trigger table
    IF TG_TABLE_NAME = 'video_likes' THEN
        v_type := 'like';
        v_message := COALESCE(v_actor_username, 'Someone') || ' liked your video: ' || COALESCE(v_video_caption, 'Untitled');
    ELSIF TG_TABLE_NAME = 'comments' THEN
        v_type := 'comment';
        v_message := COALESCE(v_actor_username, 'Someone') || ' commented on your video: ' || COALESCE(v_video_caption, 'Untitled');
    END IF;

    -- Insert into notifications table
    INSERT INTO public.notifications (
        user_id,
        actor_id,
        type,
        video_id,
        message,
        metadata
    ) VALUES (
        v_video_owner_id,
        NEW.user_id,
        v_type,
        NEW.video_id,
        v_message,
        jsonb_build_object('video_id', NEW.video_id)
    );

    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 2. Create triggers for Likes and Comments
DROP TRIGGER IF EXISTS trg_on_video_like_notify ON public.video_likes;
CREATE TRIGGER trg_on_video_like_notify
    AFTER INSERT ON public.video_likes
    FOR EACH ROW EXECUTE FUNCTION public.handle_video_engagement_notification();

DROP TRIGGER IF EXISTS trg_on_video_comment_notify ON public.comments;
CREATE TRIGGER trg_on_video_comment_notify
    AFTER INSERT ON public.comments
    FOR EACH ROW EXECUTE FUNCTION public.handle_video_engagement_notification();

-- 3. Update increment_shares to also create a notification
-- We have to modify the function since shares aren't in a separate table with user_id
CREATE OR REPLACE FUNCTION public.increment_shares(p_video_id text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'auth', 'extensions', 'pg_temp'
AS $$
DECLARE
    v_video_owner_id uuid;
    v_video_caption text;
    v_actor_id uuid;
    v_actor_username text;
BEGIN
    -- 1. Increment the share count
    UPDATE public.videos v
    SET shares_count = COALESCE(v.shares_count, 0) + 1
    WHERE v.id = p_video_id::uuid
    RETURNING user_id, caption INTO v_video_owner_id, v_video_caption;

    -- 2. Try to get the actor (authenticated user)
    v_actor_id := auth.uid();
    
    -- 3. If we have an actor and it's not the owner, create a notification
    IF v_actor_id IS NOT NULL AND v_actor_id != v_video_owner_id THEN
        SELECT username INTO v_actor_username
        FROM public.profiles
        WHERE id = v_actor_id;

        INSERT INTO public.notifications (
            user_id,
            actor_id,
            type,
            video_id,
            message,
            metadata
        ) VALUES (
            v_video_owner_id,
            v_actor_id,
            'share',
            p_video_id::uuid,
            COALESCE(v_actor_username, 'Someone') || ' shared your video: ' || COALESCE(v_video_caption, 'Untitled'),
            jsonb_build_object('video_id', p_video_id::uuid)
        );
    END IF;
END;
$$;

-- 4. Milestone Notifications Function
CREATE OR REPLACE FUNCTION public.handle_milestone_notifications()
RETURNS TRIGGER AS $$
DECLARE
    v_username text;
BEGIN
    -- Milestone: 1,000 Views
    IF NEW.total_views >= 1000 AND OLD.total_views < 1000 THEN
        INSERT INTO public.notifications (user_id, type, message)
        VALUES (NEW.user_id, 'milestone', 'Legendary! Your channel just crossed 1,000 total views! 🚀');
    END IF;

    -- Milestone: 100 Likes
    IF NEW.total_likes >= 100 AND OLD.total_likes < 100 THEN
        INSERT INTO public.notifications (user_id, type, message)
        VALUES (NEW.user_id, 'milestone', 'Neural Pulse detected! You''ve reached 100 total likes! ❤️');
    END IF;

    -- Milestone: Top Creator Unlock (e.g. 5000 balance or something)
    -- For now let's use a view threshold as a proxy for "Top Creator" status if not otherwise defined
    IF NEW.total_views >= 5000 AND OLD.total_views < 5000 THEN
        INSERT INTO public.notifications (user_id, type, message)
        VALUES (NEW.user_id, 'unlock', 'UNLOCKED: You have reached Top Creator status! New monetization nodes manifesting. 💎');
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 5. Create trigger for Milestones
DROP TRIGGER IF EXISTS trg_on_blogger_stats_milestone ON public.blogger_stats;
CREATE TRIGGER trg_on_blogger_stats_milestone
    AFTER UPDATE ON public.blogger_stats
    FOR EACH ROW EXECUTE FUNCTION public.handle_milestone_notifications();

-- 6. Cleanup handle_notification_insert to be simpler and focus on the push payload
-- This function is what the Edge Function/Webhook will use as a reference if needed,
-- but the Webhook will likely just send the raw record.
-- We keep it for documentation of how types map to push titles.
CREATE OR REPLACE FUNCTION public.handle_notification_insert()
RETURNS TRIGGER AS $$
BEGIN
    -- This function now just serves as a marker for the notification trigger.
    -- The actual push is handled by a Supabase Webhook on the notifications table.
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 7. Follow Notifications
CREATE OR REPLACE FUNCTION public.handle_follow_notification()
RETURNS TRIGGER AS $$
DECLARE
    v_follower_username text;
BEGIN
    -- Resolve follower username
    SELECT username INTO v_follower_username
    FROM public.profiles
    WHERE id = NEW.follower_id;

    -- Insert into notifications table
    INSERT INTO public.notifications (
        user_id,
        actor_id,
        type,
        message,
        metadata
    ) VALUES (
        NEW.following_id,
        NEW.follower_id,
        'follow',
        COALESCE(v_follower_username, 'Someone') || ' is now following your frequency.',
        jsonb_build_object('follower_id', NEW.follower_id)
    );

    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trg_on_follow_notify ON public.follows;
CREATE TRIGGER trg_on_follow_notify
    AFTER INSERT ON public.follows
    FOR EACH ROW EXECUTE FUNCTION public.handle_follow_notification();

-- 8. Achievement & Academy Notifications
CREATE OR REPLACE FUNCTION public.handle_achievement_notification()
RETURNS TRIGGER AS $$
BEGIN
    IF TG_TABLE_NAME = 'creator_achievements' THEN
        INSERT INTO public.notifications (
            user_id,
            type,
            message,
            metadata
        ) VALUES (
            NEW.user_id,
            'milestone',
            'Achievement Unlocked: ' || initcap(replace(NEW.type, '_', ' ')) || '! 🏆',
            NEW.metadata
        );
    ELSIF TG_TABLE_NAME = 'user_academy_progress' AND NEW.status = 'completed' THEN
        INSERT INTO public.notifications (
            user_id,
            type,
            message,
            metadata
        ) VALUES (
            NEW.user_id,
            'unlock',
            'Academy Module Complete: ' || initcap(replace(NEW.module_id, '_', ' ')) || '! 🎓',
            jsonb_build_object('module_id', NEW.module_id)
        );
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trg_on_achievement_notify ON public.creator_achievements;
CREATE TRIGGER trg_on_achievement_notify
    AFTER INSERT ON public.creator_achievements
    FOR EACH ROW EXECUTE FUNCTION public.handle_achievement_notification();

DROP TRIGGER IF EXISTS trg_on_academy_complete_notify ON public.user_academy_progress;
CREATE TRIGGER trg_on_academy_complete_notify
    AFTER UPDATE ON public.user_academy_progress
    FOR EACH ROW 
    WHEN (OLD.status IS DISTINCT FROM NEW.status AND NEW.status = 'completed')
    EXECUTE FUNCTION public.handle_achievement_notification();

-- 9. Staking Unlock Notifications
CREATE OR REPLACE FUNCTION public.handle_stake_unlock_notification()
RETURNS TRIGGER AS $$
BEGIN
    IF (OLD.status = 'locked' AND NEW.status = 'unlocked') THEN
        INSERT INTO public.notifications (
            user_id,
            type,
            message,
            metadata
        ) VALUES (
            NEW.user_id,
            'unlock',
            'Neural Resonance Complete: Your ' || NEW.amount || ' coins have been unlocked with yield! 💎',
            jsonb_build_object('stake_id', NEW.id, 'amount', NEW.amount)
        );
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trg_on_stake_unlock_notify ON public.staked_assets;
CREATE TRIGGER trg_on_stake_unlock_notify
    AFTER UPDATE ON public.staked_assets
    FOR EACH ROW EXECUTE FUNCTION public.handle_stake_unlock_notification();

NOTIFY pgrst, 'reload schema';

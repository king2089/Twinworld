-- Spectral Edition: High-Fidelity Neural Dispatch Hardening (v2.9.5)
-- Resolving the signaling gap for Likes, Gifts, and Messages.

-- 0. Ensure Schema Integrity (Adding missing columns if they don't exist)
DO $$ 
BEGIN 
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='notifications' AND column_name='sender_id') THEN
        ALTER TABLE public.notifications ADD COLUMN sender_id uuid REFERENCES auth.users(id);
    END IF;
END $$;

-- 1. Harden the Engagement Notification Function
-- Ensures both actor_id and sender_id are populated and metadata is enriched.
CREATE OR REPLACE FUNCTION public.handle_video_engagement_notification()
RETURNS TRIGGER 
LANGUAGE plpgsql 
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_video_owner_id uuid;
    v_video_caption text;
    v_type text;
    v_message text;
    v_actor_username text;
    v_title text;
BEGIN
    -- Resolve the video owner and caption
    SELECT user_id, caption INTO v_video_owner_id, v_video_caption
    FROM public.videos
    WHERE id = NEW.video_id;

    -- Neural Guard: Don't notify self
    IF v_video_owner_id IS NULL OR v_video_owner_id = NEW.user_id THEN
        RETURN NEW;
    END IF;

    -- Resolve actor identity
    SELECT username INTO v_actor_username
    FROM public.profiles
    WHERE id = NEW.user_id;

    -- Manifest Payload
    IF TG_TABLE_NAME = 'video_likes' THEN
        v_type := 'like';
        v_title := 'New Neural Like ❤️';
        v_message := COALESCE(v_actor_username, 'Someone') || ' resonated with your vibe.';
    ELSIF TG_TABLE_NAME = 'comments' THEN
        v_type := 'comment';
        v_title := 'Neural Message 💬';
        v_message := COALESCE(v_actor_username, 'Someone') || ' shared a frequency on your video.';
    END IF;

    -- Atomic Insertion into the Notification Registry
    INSERT INTO public.notifications (
        user_id,
        actor_id,
        sender_id,
        type,
        video_id,
        message,
        metadata
    ) VALUES (
        v_video_owner_id,
        NEW.user_id,
        NEW.user_id,
        v_type,
        NEW.video_id,
        v_message,
        jsonb_build_object(
            'video_id', NEW.video_id,
            'title', v_title,
            'actor_username', v_actor_username,
            'type', v_type
        )
    );

    RETURN NEW;
END;
$$;

-- 2. Harden the Gifting Notification Function
CREATE OR REPLACE FUNCTION public.handle_gift_notification()
RETURNS TRIGGER 
LANGUAGE plpgsql 
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_sender_username text;
    v_sender_id uuid;
    v_gift_name text;
    v_title text;
BEGIN
    -- Only notify on positive transactions (receipts) of type 'gift'
    IF NEW.type = 'gift' AND NEW.amount > 0 THEN
        v_sender_id := (NEW.metadata->>'sender_id')::uuid;
        v_gift_name := COALESCE(NEW.metadata->>'gift_name', 'a gift');
        v_title := 'Neural Gift Received! 💎';

        SELECT username INTO v_sender_username
        FROM public.profiles
        WHERE id = v_sender_id;

        INSERT INTO public.notifications (
            user_id,
            actor_id,
            sender_id,
            type,
            message,
            metadata
        ) VALUES (
            NEW.user_id,
            v_sender_id,
            v_sender_id,
            'gift',
            COALESCE(v_sender_username, 'Someone') || ' transmitted ' || v_gift_name || ' to you.',
            jsonb_build_object(
                'gift_id', NEW.id,
                'gift_name', v_gift_name,
                'title', v_title,
                'actor_username', v_sender_username,
                'type', 'gift'
            )
        );
    END IF;

    RETURN NEW;
END;
$$;

-- 3. Harden the Direct Push Dispatcher (pg_net)
-- Improved identity resolution and payload mapping.
CREATE OR REPLACE FUNCTION public.handle_notification_insert()
RETURNS TRIGGER 
LANGUAGE plpgsql 
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_recipient_token text;
    v_sender_username text;
    v_body text;
    v_title text;
    v_project_id text := 'ucfzkreczbzfqvjnelwk'; 
    v_actor_id uuid;
BEGIN
    -- 1. Get recipient token
    SELECT push_token INTO v_recipient_token 
    FROM public.profiles 
    WHERE id = NEW.user_id;

    -- Neural Guard: Exit if no token
    IF v_recipient_token IS NULL THEN
        RETURN NEW;
    END IF;

    -- 2. Resolve Sender Identity (Resilient Check)
    v_actor_id := COALESCE(NEW.actor_id, NEW.sender_id);
    IF v_actor_id IS NOT NULL THEN
        SELECT username INTO v_sender_username 
        FROM public.profiles 
        WHERE id = v_actor_id;
    END IF;

    -- 3. Resolve Title & Body from Registry or Metadata
    v_title := COALESCE(NEW.metadata->>'title', 'Twin World Pulse');
    
    CASE NEW.type
        WHEN 'like' THEN
            v_title := 'New Neural Like ❤️';
            v_body := COALESCE(v_sender_username, 'Someone') || ' resonated with your vibe.';
        WHEN 'comment' THEN
            v_title := 'Neural Message 💬';
            v_body := COALESCE(v_sender_username, 'Someone') || ' shared a frequency on your video.';
        WHEN 'follow' THEN
            v_title := 'New Frequency Sync 🔗';
            v_body := COALESCE(v_sender_username, 'Someone') || ' is now following your frequency.';
        WHEN 'gift' THEN
            v_title := 'Neural Gift Received! 🎁';
            v_body := COALESCE(v_sender_username, 'Someone') || ' transmitted value to you!';
        WHEN 'message' THEN
            v_title := 'New Message 💬';
            v_body := 'new message from @' || COALESCE(v_sender_username, 'user');
        WHEN 'video_call' THEN
            v_title := '@' || COALESCE(v_sender_username, 'Someone') || ' is calling';
            v_body := 'Incoming Neural Frequency 🌌';
        WHEN 'missed_call' THEN
            v_title := 'Missed Call';
            v_body := 'Missed call from @' || COALESCE(v_sender_username, 'Someone');
        ELSE
            v_body := NEW.message;
    END CASE;

    -- 4. Dispatch via pg_net
    PERFORM net.http_post(
        url := 'https://' || v_project_id || '.supabase.co/functions/v1/neural-push-dispatcher',
        headers := jsonb_build_object(
            'Content-Type', 'application/json',
            'Authorization', 'Bearer ' || COALESCE(
                current_setting('app.settings.service_role_key', true),
                current_setting('vault.service_role_key', true),
                ''
            )
        ),
        body := jsonb_build_object(
            'table', 'notifications',
            'type', 'INSERT',
            'record', jsonb_build_object(
                'id', NEW.id,
                'user_id', NEW.user_id,
                'type', NEW.type,
                'message', v_body,
                'metadata', NEW.metadata,
                'title', v_title,
                'push_token', v_recipient_token
            )
        )
    );

    RETURN NEW;
END;
$$;

-- 4. Re-manifest Triggers (Ensures latest logic is active)
DROP TRIGGER IF EXISTS trg_on_video_like_notify ON public.video_likes;
CREATE TRIGGER trg_on_video_like_notify
    AFTER INSERT ON public.video_likes
    FOR EACH ROW EXECUTE FUNCTION public.handle_video_engagement_notification();

DROP TRIGGER IF EXISTS trg_on_video_comment_notify ON public.comments;
CREATE TRIGGER trg_on_video_comment_notify
    AFTER INSERT ON public.comments
    FOR EACH ROW EXECUTE FUNCTION public.handle_video_engagement_notification();

DROP TRIGGER IF EXISTS trg_on_gift_notify ON public.wallet_transactions;
CREATE TRIGGER trg_on_gift_notify
    AFTER INSERT ON public.wallet_transactions
    FOR EACH ROW EXECUTE FUNCTION public.handle_gift_notification();

DROP TRIGGER IF EXISTS trg_on_notification_dispatch ON public.notifications;
CREATE TRIGGER trg_on_notification_dispatch
    AFTER INSERT ON public.notifications
    FOR EACH ROW EXECUTE FUNCTION public.handle_notification_insert();

-- 5. Ensure Permissions are manifest
GRANT ALL ON TABLE public.notifications TO postgres, service_role;
GRANT ALL ON TABLE public.video_likes TO postgres, service_role;
GRANT ALL ON TABLE public.wallet_transactions TO postgres, service_role;

-- 6. Reload Schema
NOTIFY pgrst, 'reload schema';

-- Manifesting direct Neural Dispatcher link
-- This bypasses the need for Dashboard Webhooks by using the pg_net extension

-- 1. Enable extensions (requires superuser, which service_role usually has in migrations)
CREATE EXTENSION IF NOT EXISTS pg_net;

-- 2. Update handle_notification_insert to call the Edge Function directly
CREATE OR REPLACE FUNCTION public.handle_notification_insert()
RETURNS TRIGGER AS $$
DECLARE
    v_recipient_token text;
    v_sender_username text;
    v_body text;
    v_title text;
    v_project_id text := 'ucfzkreczbzfqvjnelwk'; -- Autoritative Neural Project ID
    v_function_url text;
BEGIN
    -- 1. Get recipient token
    SELECT push_token INTO v_recipient_token 
    FROM public.profiles 
    WHERE id = NEW.user_id;

    -- 2. Exit if no token
    IF v_recipient_token IS NULL THEN
        RETURN NEW;
    END IF;

    -- 3. Resolve identity
    IF NEW.actor_id IS NOT NULL THEN
        SELECT username INTO v_sender_username 
        FROM public.profiles 
        WHERE id = NEW.actor_id;
    END IF;

    -- 4. Construct payload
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
            v_body := COALESCE(v_sender_username, 'Someone') || ' transmitted a ' || COALESCE(NEW.metadata->>'gift_name', 'gift') || ' to you!';
        WHEN 'message' THEN
            v_title := 'New Message 💬';
            v_body := 'new message from @' || COALESCE(v_sender_username, 'user');
        WHEN 'video_call' THEN
            v_title := 'Incoming Neural Frequency 🌌';
            v_body := COALESCE(v_sender_username, 'Someone') || ' is inviting you to a high-fidelity sync.';
        ELSE
            v_title := 'Twin World Pulse';
            v_body := NEW.message;
    END CASE;

    -- 5. Dispatch via pg_net (Asynchronous HTTP Request)
    -- We point to the local Edge Function endpoint. 
    -- Note: v_project_id should be your Supabase reference ID.
    -- If you are unsure, you can find it in your project settings URL: https://supabase.com/dashboard/project/[REF_ID]
    
    PERFORM net.http_post(
        url := 'https://' || v_project_id || '.supabase.co/functions/v1/neural-push-dispatcher',
        headers := jsonb_build_object(
            'Content-Type', 'application/json',
            'Authorization', 'Bearer ' || current_setting('vault.service_role_key', true) -- Assuming service_role key is in settings
        ),
        body := jsonb_build_object(
            'table', 'notifications',
            'record', jsonb_build_object(
                'user_id', NEW.user_id,
                'type', NEW.type,
                'message', v_body,
                'metadata', NEW.metadata,
                'title', v_title
            )
        )
    );

    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 3. Create trigger on notifications table
DROP TRIGGER IF EXISTS trg_on_notification_dispatch ON public.notifications;
CREATE TRIGGER trg_on_notification_dispatch
    AFTER INSERT ON public.notifications
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_notification_insert();

NOTIFY pgrst, 'reload schema';

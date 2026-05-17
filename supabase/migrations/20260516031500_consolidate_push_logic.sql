-- Consolidate Push Notification Logic: v2.9.5 'Spectral Edition' Stability
-- Resolves column inconsistency between push_token and expo_push_token

-- 1. Ensure push_token is the primary column
DO $$ 
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'profiles' AND column_name = 'expo_push_token') THEN
        -- Move data if push_token is null
        UPDATE public.profiles 
        SET push_token = expo_push_token 
        WHERE push_token IS NULL AND expo_push_token IS NOT NULL;
        
        -- We keep the column for a bit to avoid breaking any legacy triggers during migration, 
        -- but we will update the triggers to use push_token.
    END IF;
END $$;

-- 2. Update handle_notification_insert to use the correct source of truth (push_token)
CREATE OR REPLACE FUNCTION public.handle_notification_insert()
RETURNS TRIGGER AS $$
DECLARE
    v_recipient_token text;
    v_sender_username text;
    v_body text;
    v_title text;
BEGIN
    -- 1. Get recipient token from the correct column (push_token)
    SELECT push_token INTO v_recipient_token 
    FROM public.profiles 
    WHERE id = NEW.user_id;

    -- 2. Exit if no token
    IF v_recipient_token IS NULL THEN
        RETURN NEW;
    END IF;

    -- 3. Construct title and body based on type (optimized for 'Spectral Edition')
    IF NEW.actor_id IS NOT NULL THEN
        SELECT username INTO v_sender_username 
        FROM public.profiles 
        WHERE id = NEW.actor_id;
    END IF;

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
        ELSE
            v_title := 'Twin World Pulse';
            v_body := NEW.message;
    END CASE;

    -- 4. Note: The actual push transmission is handled by a Supabase Webhook 
    -- pointing to the 'neural-push-dispatcher' Edge Function.
    -- This trigger function primarily ensures data integrity for the notifications table.

    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 3. Finalize column audit: ensure expo_push_token is no longer the primary reference
COMMENT ON COLUMN public.profiles.push_token IS 'Primary Expo Push Token for high-fidelity off-screen notifications.';

-- 4. Grant necessary permissions for the dispatcher function's service role
GRANT SELECT ON public.profiles TO service_role;
GRANT SELECT ON public.notifications TO service_role;

-- 5. Enable notifications by default for all existing and future profiles
ALTER TABLE public.profiles ALTER COLUMN notifications_enabled SET DEFAULT true;
UPDATE public.profiles SET notifications_enabled = true WHERE notifications_enabled IS FALSE;

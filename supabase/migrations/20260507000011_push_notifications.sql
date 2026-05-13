-- Add expo_push_token to profiles
ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS expo_push_token text;

-- Create function to trigger push notification
CREATE OR REPLACE FUNCTION public.handle_notification_insert()
RETURNS TRIGGER AS $$
DECLARE
    v_recipient_token text;
    v_sender_username text;
    v_body text;
    v_title text;
BEGIN
    -- 1. Get recipient token
    SELECT expo_push_token INTO v_recipient_token 
    FROM public.profiles 
    WHERE id = NEW.user_id;

    -- 2. Exit if no token
    IF v_recipient_token IS NULL THEN
        RETURN NEW;
    END IF;

    -- 3. Get sender username
    IF NEW.actor_id IS NOT NULL THEN
        SELECT username INTO v_sender_username 
        FROM public.profiles 
        WHERE id = NEW.actor_id;
    END IF;

    -- 4. Construct title and body based on type
    CASE NEW.type
        WHEN 'gift' THEN
            v_title := 'New Neural Gift!';
            v_body := COALESCE(v_sender_username, 'Someone') || ' transmitted a ' || COALESCE(NEW.metadata->>'gift_name', 'gift') || ' to you!';
        WHEN 'follow' THEN
            v_title := 'New Frequency Sync';
            v_body := COALESCE(v_sender_username, 'Someone') || ' started following your frequency.';
        WHEN 'comment' THEN
            v_title := 'Neural Message';
            v_body := COALESCE(v_sender_username, 'Someone') || ' commented: ' || COALESCE(NEW.message, '...');
        ELSE
            v_title := 'Clover Pulse';
            v_body := NEW.message;
    END CASE;

    -- 5. Call Edge Function via HTTP (requires pg_net extension)
    -- If pg_net is not available, this logic should be handled by a Supabase Webhook
    -- For this implementation, we'll assume a Webhook is configured in the Dashboard
    -- pointing to: https://[PROJECT_ID].supabase.co/functions/v1/neural-push-dispatcher
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create trigger
DROP TRIGGER IF EXISTS on_notification_created ON public.notifications;
CREATE TRIGGER on_notification_created
  AFTER INSERT ON public.notifications
  FOR EACH ROW EXECUTE FUNCTION public.handle_notification_insert();

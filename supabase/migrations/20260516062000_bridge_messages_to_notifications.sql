-- Bridge: Manifesting Message Notifications in the Neural Registry
-- This trigger ensures that every row inserted into 'messages' manifests as a 'notification'

CREATE OR REPLACE FUNCTION public.handle_message_notification()
RETURNS TRIGGER AS $$
BEGIN
    -- Neural Guard: Avoid notifying for system signaling messages
    IF NEW.content LIKE 'CALL_SIGNAL:%' THEN
        RETURN NEW;
    END IF;

    -- 1. Insert into notifications table
    -- The type 'message' will be handled by the direct push dispatcher
    INSERT INTO public.notifications (
        user_id,    -- The recipient
        actor_id,   -- The sender
        sender_id,  -- The sender (aliased)
        type,
        message,    -- We store the raw content, but push dispatcher will override body
        metadata
    ) VALUES (
        NEW.receiver_id,
        NEW.sender_id,
        NEW.sender_id,
        'message',
        NEW.content,
        jsonb_build_object('message_id', NEW.id)
    );

    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 2. Create trigger on messages table
DROP TRIGGER IF EXISTS trg_on_message_notify ON public.messages;
CREATE TRIGGER trg_on_message_notify
    AFTER INSERT ON public.messages
    FOR EACH ROW
    -- Neural Guard: Avoid notifying for system/AI messages if they use specific patterns
    -- (Assuming AI messages are handled differently or we want to notify for them too)
    EXECUTE FUNCTION public.handle_message_notification();

NOTIFY pgrst, 'reload schema';

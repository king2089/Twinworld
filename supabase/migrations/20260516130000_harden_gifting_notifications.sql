-- Consolidated Engagement Notification Hardening: Gifting & De-duplication
-- This migration ensures that gifting notifications are handled atomically by the database
-- to prevent duplicates across RPC, Stripe, and manual JS calls.

-- 1. Create a trigger function for wallet transactions (Gifting)
CREATE OR REPLACE FUNCTION public.handle_gift_notification()
RETURNS TRIGGER AS $$
DECLARE
    v_sender_username text;
    v_sender_id uuid;
    v_gift_name text;
BEGIN
    -- Only notify on positive transactions (receipts) of type 'gift'
    IF NEW.type = 'gift' AND NEW.amount > 0 THEN
        -- Resolve sender and gift info from metadata
        v_sender_id := (NEW.metadata->>'sender_id')::uuid;
        v_gift_name := COALESCE(NEW.metadata->>'gift_name', 'a gift');

        -- Resolve sender username
        SELECT username INTO v_sender_username
        FROM public.profiles
        WHERE id = v_sender_id;

        -- Insert into notifications table
        INSERT INTO public.notifications (
            user_id,    -- The recipient
            actor_id,   -- The sender
            type,
            message,
            metadata
        ) VALUES (
            NEW.user_id,
            v_sender_id,
            'gift_received',
            COALESCE(v_sender_username, 'Someone') || ' transmitted ' || v_gift_name || ' to you. 💎',
            NEW.metadata
        );
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 2. Create trigger on wallet_transactions
DROP TRIGGER IF EXISTS trg_on_gift_notify ON public.wallet_transactions;
CREATE TRIGGER trg_on_gift_notify
    AFTER INSERT ON public.wallet_transactions
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_gift_notification();

-- 3. Update send_vibe_gift RPC to remove manual notification (preventing double notification)
CREATE OR REPLACE FUNCTION public.send_vibe_gift(
    target_user_id uuid,
    gift_amount decimal,
    gift_type text
)
RETURNS json AS $$
DECLARE
    v_sender_id uuid;
BEGIN
    v_sender_id := auth.uid();
    
    -- 1. Deduct from sender (as a negative transaction)
    INSERT INTO public.wallet_transactions (user_id, amount, type, metadata)
    VALUES (v_sender_id, -gift_amount, 'gift', jsonb_build_object('recipient_id', target_user_id, 'gift_name', gift_type));
    
    -- 2. Add to recipient (This will trigger trg_on_gift_notify)
    INSERT INTO public.wallet_transactions (user_id, amount, type, metadata)
    VALUES (target_user_id, gift_amount, 'gift', jsonb_build_object('sender_id', v_sender_id, 'gift_name', gift_type));
    
    -- 3. Manual notification insert REMOVED - now handled by trigger
    
    RETURN json_build_object('success', true);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

NOTIFY pgrst, 'reload schema';

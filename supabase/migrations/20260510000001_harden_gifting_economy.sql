-- Function to get wallet balance
CREATE OR REPLACE FUNCTION get_wallet_balance(p_user_id uuid)
RETURNS decimal AS $$
DECLARE
    v_balance decimal;
BEGIN
    SELECT COALESCE(SUM(amount), 0) INTO v_balance
    FROM public.wallet_transactions
    WHERE user_id = p_user_id;
    
    RETURN v_balance;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Updated gift sending with balance check
CREATE OR REPLACE FUNCTION send_vibe_gift(
    target_user_id uuid,
    gift_amount decimal,
    gift_type text
)
RETURNS json AS $$
DECLARE
    v_sender_id uuid;
    v_balance decimal;
BEGIN
    v_sender_id := auth.uid();
    
    -- 1. Check balance
    v_balance := get_wallet_balance(v_sender_id);
    
    IF v_balance < gift_amount THEN
        RAISE EXCEPTION 'Insufficient neural frequency (Balance: %)', v_balance;
    END IF;
    
    -- 2. Deduct from sender
    INSERT INTO public.wallet_transactions (user_id, amount, type, metadata)
    VALUES (v_sender_id, -gift_amount, 'gift', jsonb_build_object('recipient_id', target_user_id, 'gift_name', gift_type));
    
    -- 3. Add to recipient
    INSERT INTO public.wallet_transactions (user_id, amount, type, metadata)
    VALUES (target_user_id, gift_amount, 'gift', jsonb_build_object('sender_id', v_sender_id, 'gift_name', gift_type));
    
    -- 4. Trigger notification
    INSERT INTO public.notifications (user_id, actor_id, type, metadata)
    VALUES (target_user_id, v_sender_id, 'gift', jsonb_build_object('amount', gift_amount, 'gift_name', gift_type));
    
    RETURN json_build_object('success', true, 'new_balance', v_balance - gift_amount);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

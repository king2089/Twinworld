-- Create Wallet Transactions table
CREATE TABLE IF NOT EXISTS public.wallet_transactions (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
    amount decimal(10,2) NOT NULL,
    type text NOT NULL CHECK (type IN ('gift', 'payout', 'recharge', 'referral')),
    status text DEFAULT 'completed' CHECK (status IN ('pending', 'completed', 'failed')),
    metadata jsonb DEFAULT '{}'::jsonb,
    created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- RLS for wallet_transactions
ALTER TABLE public.wallet_transactions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own transactions" 
ON public.wallet_transactions FOR SELECT 
USING (auth.uid() = user_id);

-- RPC to send a gift
CREATE OR REPLACE FUNCTION send_vibe_gift(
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
    
    -- 2. Add to recipient
    INSERT INTO public.wallet_transactions (user_id, amount, type, metadata)
    VALUES (target_user_id, gift_amount, 'gift', jsonb_build_object('sender_id', v_sender_id, 'gift_name', gift_type));
    
    -- 3. Trigger notification (logic handled by DB trigger or Edge Function)
    INSERT INTO public.notifications (user_id, actor_id, type, metadata)
    VALUES (target_user_id, v_sender_id, 'gift', jsonb_build_object('amount', gift_amount, 'gift_name', gift_type));
    
    RETURN json_build_object('success', true);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

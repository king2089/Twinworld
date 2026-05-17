-- Phase 4.1: Staking Infrastructure
CREATE TABLE IF NOT EXISTS public.staked_assets (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
    amount NUMERIC NOT NULL,
    duration_days INTEGER NOT NULL,
    apy NUMERIC NOT NULL,
    unlock_at TIMESTAMP WITH TIME ZONE NOT NULL,
    status TEXT DEFAULT 'locked',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Phase 4.2: Batch Manifestation RPC
-- Allows sending coins to multiple recipients in a single transaction
CREATE OR REPLACE FUNCTION public.burst_manifest_coins(
    sender_id UUID,
    recipient_ids UUID[],
    amount_per_node NUMERIC
) RETURNS VOID AS $$
DECLARE
    total_amount NUMERIC;
    recipient_id UUID;
BEGIN
    total_amount := amount_per_node * array_length(recipient_ids, 1);
    
    -- 1. Check sender balance
    IF (SELECT coins FROM public.profiles WHERE id = sender_id) < total_amount THEN
        RAISE EXCEPTION 'Insufficient coins for burst manifestation';
    END IF;

    -- 2. Deduct from sender
    UPDATE public.profiles SET coins = coins - total_amount WHERE id = sender_id;

    -- 3. Loop through recipients and add earnings (80% revenue share)
    FOREACH recipient_id IN ARRAY recipient_ids LOOP
        UPDATE public.profiles SET earnings = earnings + (amount_per_node * 0.8) WHERE id = recipient_id;
        
        -- Log individual transactions
        INSERT INTO public.transactions (user_id, type, amount, description, status)
        VALUES (recipient_id, 'revenue', amount_per_node * 0.8, 'Received burst manifestation', 'completed');
    END LOOP;

    -- 4. Log sender transaction
    INSERT INTO public.transactions (user_id, type, amount, description, status)
    VALUES (sender_id, 'spend', -total_amount, 'Executed burst manifestation', 'completed');

END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create Gamer Tournament Payouts table
CREATE TABLE IF NOT EXISTS public.gamer_tournament_payouts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tournament_id UUID NOT NULL REFERENCES public.gamer_tournaments(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    prize_amount DECIMAL(12,2) NOT NULL,
    placement INTEGER NOT NULL CHECK (placement IN (1, 2, 3)), -- 1 = First, 2 = Second, 3 = Third
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE public.gamer_tournament_payouts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view their own tournament payouts" ON public.gamer_tournament_payouts;
CREATE POLICY "Users can view their own tournament payouts" 
ON public.gamer_tournament_payouts FOR SELECT 
USING (auth.uid() = user_id);

-- RPC: Join tournament with automated fee deduction
CREATE OR REPLACE FUNCTION public.join_gamer_tournament(p_tournament_id uuid)
RETURNS json AS $$
DECLARE
    v_user_id uuid;
    v_fee decimal(10,2);
    v_balance decimal(12,2);
BEGIN
    v_user_id := auth.uid();
    IF v_user_id IS NULL THEN
        RETURN json_build_object('success', false, 'error', 'Unauthorized');
    END IF;

    -- Get entry fee
    SELECT entry_fee INTO v_fee 
    FROM public.gamer_tournaments 
    WHERE id = p_tournament_id AND is_active = true;

    IF v_fee IS NULL THEN
        RETURN json_build_object('success', false, 'error', 'Tournament not found or inactive');
    END IF;

    -- Initialize gamer_stats row if it doesn't exist
    INSERT INTO public.gamer_stats (user_id, current_balance)
    VALUES (v_user_id, 0.00)
    ON CONFLICT (user_id) DO NOTHING;

    -- Get current balance
    SELECT COALESCE(current_balance, 0.00) INTO v_balance 
    FROM public.gamer_stats 
    WHERE user_id = v_user_id;

    IF v_balance < v_fee THEN
        RETURN json_build_object('success', false, 'error', 'Insufficient balance');
    END IF;

    -- Deduct entry fee
    UPDATE public.gamer_stats 
    SET current_balance = current_balance - v_fee,
        updated_at = NOW()
    WHERE user_id = v_user_id;

    -- Insert participation
    INSERT INTO public.tournament_participants (user_id, tournament_id, paid_amount, joined_at)
    VALUES (v_user_id, p_tournament_id, v_fee, NOW());

    RETURN json_build_object('success', true);
EXCEPTION
    WHEN unique_violation THEN
        RETURN json_build_object('success', false, 'error', 'Already registered');
    WHEN others THEN
        RETURN json_build_object('success', false, 'error', SQLERRM);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- RPC: Admin tournament prize disbursement
CREATE OR REPLACE FUNCTION public.disburse_tournament_prize(
    p_tournament_id uuid,
    p_first_place uuid,
    p_first_prize decimal,
    p_second_place uuid DEFAULT null,
    p_second_prize decimal DEFAULT 0,
    p_third_place uuid DEFAULT null,
    p_third_prize decimal DEFAULT 0
)
RETURNS json AS $$
BEGIN
    -- 1. Disburse first place
    IF p_first_place IS NOT NULL AND p_first_prize > 0 THEN
        INSERT INTO public.gamer_stats (user_id, current_balance)
        VALUES (p_first_place, p_first_prize)
        ON CONFLICT (user_id) DO UPDATE SET
            current_balance = public.gamer_stats.current_balance + EXCLUDED.current_balance,
            updated_at = NOW();

        INSERT INTO public.gamer_tournament_payouts (tournament_id, user_id, prize_amount, placement)
        VALUES (p_tournament_id, p_first_place, p_first_prize, 1);
    END IF;

    -- 2. Disburse second place
    IF p_second_place IS NOT NULL AND p_second_prize > 0 THEN
        INSERT INTO public.gamer_stats (user_id, current_balance)
        VALUES (p_second_place, p_second_prize)
        ON CONFLICT (user_id) DO UPDATE SET
            current_balance = public.gamer_stats.current_balance + EXCLUDED.current_balance,
            updated_at = NOW();

        INSERT INTO public.gamer_tournament_payouts (tournament_id, user_id, prize_amount, placement)
        VALUES (p_tournament_id, p_second_place, p_second_prize, 2);
    END IF;

    -- 3. Disburse third place
    IF p_third_place IS NOT NULL AND p_third_prize > 0 THEN
        INSERT INTO public.gamer_stats (user_id, current_balance)
        VALUES (p_third_place, p_third_prize)
        ON CONFLICT (user_id) DO UPDATE SET
            current_balance = public.gamer_stats.current_balance + EXCLUDED.current_balance,
            updated_at = NOW();

        INSERT INTO public.gamer_tournament_payouts (tournament_id, user_id, prize_amount, placement)
        VALUES (p_tournament_id, p_third_place, p_third_prize, 3);
    END IF;

    -- 4. Mark tournament as inactive
    UPDATE public.gamer_tournaments 
    SET is_active = false 
    WHERE id = p_tournament_id;

    RETURN json_build_object('success', true);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Notify PostgREST
NOTIFY pgrst, 'reload schema';

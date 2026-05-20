-- Create secure tables and procedures for Tournament Prize Disbursements
CREATE TABLE IF NOT EXISTS public.gamer_tournament_payouts (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    tournament_id uuid REFERENCES public.gamer_tournaments(id) ON DELETE CASCADE,
    winner_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
    rank integer NOT NULL, -- 1 = 1st, 2 = 2nd, 3 = 3rd
    payout_amount decimal(12,4) NOT NULL,
    transaction_hash text,
    created_at timestamp with time zone DEFAULT NOW()
);

-- RPC 1: Join Gamer Tournament with balance deduction
CREATE OR REPLACE FUNCTION public.join_gamer_tournament(
    p_user_id uuid,
    p_tournament_id uuid,
    p_entry_fee decimal(12,4)
)
RETURNS boolean AS $$
DECLARE
    v_current_balance decimal(12,4);
BEGIN
    -- 1. Check if user is already registered
    IF EXISTS (
        SELECT 1 FROM public.tournament_participants 
        WHERE user_id = p_user_id AND tournament_id = p_tournament_id
    ) THEN
        RETURN true;
    END IF;

    -- 2. Lock stats row and fetch balance
    SELECT current_balance INTO v_current_balance
    FROM public.gamer_stats
    WHERE user_id = p_user_id
    FOR UPDATE;

    -- 3. Validate balance if fee > 0
    IF p_entry_fee > 0 THEN
        IF v_current_balance IS NULL OR v_current_balance < p_entry_fee THEN
            RAISE EXCEPTION 'Insufficient balance to join tournament';
        END IF;

        -- Deduct balance
        UPDATE public.gamer_stats
        SET current_balance = current_balance - p_entry_fee,
            updated_at = NOW()
        WHERE user_id = p_user_id;

        -- Log fee transaction
        INSERT INTO public.wallet_transactions (user_id, type, amount, status, description, created_at)
        VALUES (
            p_user_id,
            'tournament_fee',
            -p_entry_fee,
            'COMPLETED',
            'Arena Tournament Entry Registration fee',
            NOW()
        );
    END IF;

    -- 4. Insert participant record
    INSERT INTO public.tournament_participants (user_id, tournament_id, paid_amount, created_at)
    VALUES (p_user_id, p_tournament_id, p_entry_fee, NOW());

    RETURN true;
EXCEPTION
    WHEN OTHERS THEN
        RETURN false;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- RPC 2: Distribute Tournament Prize Disbursement to winner
CREATE OR REPLACE FUNCTION public.payout_gamer_tournament(
    p_tournament_id uuid,
    p_winner_id uuid,
    p_rank integer,
    p_amount decimal(12,4)
)
RETURNS boolean AS $$
BEGIN
    -- 1. Insert payout receipt
    INSERT INTO public.gamer_tournament_payouts (tournament_id, winner_id, rank, payout_amount, transaction_hash, created_at)
    VALUES (p_tournament_id, p_winner_id, p_rank, p_amount, 'TXN_' || encode(sha256(random()::text::bytea), 'hex'), NOW());

    -- 2. Increment stats balance
    INSERT INTO public.gamer_stats (user_id, current_balance, updated_at)
    VALUES (p_winner_id, p_amount, NOW())
    ON CONFLICT (user_id) DO UPDATE SET
        current_balance = public.gamer_stats.current_balance + EXCLUDED.current_balance,
        updated_at = NOW();

    -- 3. Log gift/payout transaction
    INSERT INTO public.wallet_transactions (user_id, type, amount, status, description, created_at)
    VALUES (
        p_winner_id,
        'tournament_prize',
        p_amount,
        'COMPLETED',
        'Arena Tournament Rank ' || p_rank || ' Winner Payout Prize',
        NOW()
    );

    RETURN true;
EXCEPTION
    WHEN OTHERS THEN
        RETURN false;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant execution permissions
GRANT EXECUTE ON FUNCTION public.join_gamer_tournament(uuid, uuid, decimal) TO authenticated;
GRANT EXECUTE ON FUNCTION public.join_gamer_tournament(uuid, uuid, decimal) TO anon;

GRANT EXECUTE ON FUNCTION public.payout_gamer_tournament(uuid, uuid, integer, decimal) TO authenticated;
GRANT EXECUTE ON FUNCTION public.payout_gamer_tournament(uuid, uuid, integer, decimal) TO anon;

-- Notify pgrst
NOTIFY pgrst, 'reload schema';

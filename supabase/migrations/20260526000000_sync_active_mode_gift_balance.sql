-- Drop old trigger and function
DROP TRIGGER IF EXISTS trg_on_gift_sync_gamer_balance ON public.wallet_transactions;
DROP FUNCTION IF EXISTS public.sync_gamer_gift_balance();

-- Create trigger function to sync gift receipts dynamically to active mode balance
CREATE OR REPLACE FUNCTION public.sync_active_mode_gift_balance()
RETURNS TRIGGER AS $$
DECLARE
    v_profile record;
    v_active_mode text;
BEGIN
    -- Only sync positive incoming gift transactions (receipts)
    IF NEW.type = 'gift' AND NEW.amount > 0 THEN
        -- Resolve recipient's active mode
        SELECT artist_mode_active, creator_mode_active, gamer_mode_active, blogger_mode_active
        INTO v_profile
        FROM public.profiles
        WHERE id = NEW.user_id;

        IF v_profile.artist_mode_active THEN
            v_active_mode := 'artist';
            INSERT INTO public.artist_stats (user_id, current_balance, updated_at)
            VALUES (NEW.user_id, NEW.amount, NOW())
            ON CONFLICT (user_id) DO UPDATE SET
                current_balance = public.artist_stats.current_balance + EXCLUDED.current_balance,
                updated_at = NOW();
        ELSIF v_profile.creator_mode_active THEN
            v_active_mode := 'creator';
            INSERT INTO public.creator_stats (user_id, current_balance, updated_at)
            VALUES (NEW.user_id, NEW.amount, NOW())
            ON CONFLICT (user_id) DO UPDATE SET
                current_balance = public.creator_stats.current_balance + EXCLUDED.current_balance,
                updated_at = NOW();
        ELSIF v_profile.gamer_mode_active THEN
            v_active_mode := 'gamer';
            INSERT INTO public.gamer_stats (user_id, current_balance, updated_at)
            VALUES (NEW.user_id, NEW.amount, NOW())
            ON CONFLICT (user_id) DO UPDATE SET
                current_balance = public.gamer_stats.current_balance + EXCLUDED.current_balance,
                updated_at = NOW();
        ELSE
            -- Default to blogger stats
            v_active_mode := 'blogger';
            INSERT INTO public.blogger_stats (user_id, current_balance, updated_at)
            VALUES (NEW.user_id, NEW.amount, NOW())
            ON CONFLICT (user_id) DO UPDATE SET
                current_balance = public.blogger_stats.current_balance + EXCLUDED.current_balance,
                updated_at = NOW();
        END IF;

        -- Update profiles.earnings to keep the global earnings column synchronized
        UPDATE public.profiles
        SET earnings = COALESCE(earnings, 0) + NEW.amount
        WHERE id = NEW.user_id;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Recreate trigger atomically
DROP TRIGGER IF EXISTS trg_on_gift_sync_active_mode_balance ON public.wallet_transactions;
CREATE TRIGGER trg_on_gift_sync_active_mode_balance
AFTER INSERT ON public.wallet_transactions
FOR EACH ROW
EXECUTE FUNCTION public.sync_active_mode_gift_balance();

-- Notify PostgREST to reload schema
NOTIFY pgrst, 'reload schema';

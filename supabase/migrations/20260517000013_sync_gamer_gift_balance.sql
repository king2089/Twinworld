-- Sync real-time live gifting transactions to gamer stats balance
CREATE OR REPLACE FUNCTION public.sync_gamer_gift_balance()
RETURNS TRIGGER AS $$
BEGIN
    -- Only sync positive incoming gift transactions (receipts)
    IF NEW.type = 'gift' AND NEW.amount > 0 THEN
        -- Insert default stats row if not exists, then increment current_balance
        INSERT INTO public.gamer_stats (user_id, current_balance, updated_at)
        VALUES (NEW.user_id, NEW.amount, NOW())
        ON CONFLICT (user_id) DO UPDATE SET
            current_balance = public.gamer_stats.current_balance + EXCLUDED.current_balance,
            updated_at = NOW();
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Recreate trigger atomically
DROP TRIGGER IF EXISTS trg_on_gift_sync_gamer_balance ON public.wallet_transactions;
CREATE TRIGGER trg_on_gift_sync_gamer_balance
AFTER INSERT ON public.wallet_transactions
FOR EACH ROW
EXECUTE FUNCTION public.sync_gamer_gift_balance();

-- Notify PostgREST to reload schema
NOTIFY pgrst, 'reload schema';

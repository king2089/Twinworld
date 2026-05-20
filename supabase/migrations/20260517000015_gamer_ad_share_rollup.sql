-- Sync real-time 5% gamer ad share rollup on video views
CREATE OR REPLACE FUNCTION public.sync_gamer_ad_share()
RETURNS TRIGGER AS $$
DECLARE
    v_views_diff bigint;
    v_payout_amount decimal(12,4);
BEGIN
    -- Only trigger if views increased
    IF NEW.views > COALESCE(OLD.views, 0) THEN
        v_views_diff := NEW.views - COALESCE(OLD.views, 0);
        -- Calculate 5% ad share payout: $0.005 per view
        v_payout_amount := v_views_diff * 0.0050;

        IF v_payout_amount > 0 THEN
            -- Initialize gamer_stats row if it doesn't exist, then increment current_balance
            INSERT INTO public.gamer_stats (user_id, current_balance, updated_at)
            VALUES (NEW.user_id, v_payout_amount, NOW())
            ON CONFLICT (user_id) DO UPDATE SET
                current_balance = public.gamer_stats.current_balance + EXCLUDED.current_balance,
                updated_at = NOW();
        END IF;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Bind trigger to views updates on public.videos table
DROP TRIGGER IF EXISTS trg_sync_gamer_ad_share ON public.videos;
CREATE TRIGGER trg_sync_gamer_ad_share
AFTER UPDATE OF views
ON public.videos
FOR EACH ROW
EXECUTE FUNCTION public.sync_gamer_ad_share();

-- Notify PostgREST
NOTIFY pgrst, 'reload schema';

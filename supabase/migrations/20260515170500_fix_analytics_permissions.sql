-- --- ANALYTICS PERMISSION FIX v2.9.5 ---
-- Resolves the 'permission denied for materialized view daily_feed_rollup' error.

GRANT SELECT ON public.daily_feed_rollup TO authenticated, anon;

-- Ensure all other potential rollup views are accessible for the hub analytics
-- GRANT SELECT ON public.user_engagement_rollup TO authenticated, anon;

NOTIFY pgrst, 'reload schema';

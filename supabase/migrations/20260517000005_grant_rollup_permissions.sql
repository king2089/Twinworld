-- Grant SELECT permissions on the daily_feed_rollup materialized view
GRANT SELECT ON public.daily_feed_rollup TO authenticated, anon;

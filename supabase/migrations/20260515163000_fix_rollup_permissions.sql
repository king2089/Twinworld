-- Grant permissions on daily_feed_rollup materialized view
-- This resolves the "permission denied" error during analytics fetching.

GRANT SELECT ON daily_feed_rollup TO anon, authenticated;

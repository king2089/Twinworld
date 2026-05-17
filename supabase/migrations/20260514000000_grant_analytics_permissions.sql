-- Fix permission denied for daily_feed_rollup materialized view
-- Manifesting v3.1.5 Analytics Permission Parity

GRANT SELECT ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO anon;

-- Explicit grants for materialized views (just in case)
GRANT SELECT ON TABLE public.daily_feed_rollup TO authenticated;
GRANT SELECT ON TABLE public.daily_feed_rollup TO anon;

GRANT SELECT ON TABLE public.daily_growth_rollup TO authenticated;
GRANT SELECT ON TABLE public.daily_growth_rollup TO anon;

GRANT SELECT ON TABLE public.analytics_creator_daily_deep TO authenticated;
GRANT SELECT ON TABLE public.analytics_creator_daily_deep TO anon;

GRANT SELECT ON TABLE public.analytics_live_feed_minute_rollup TO authenticated;
GRANT SELECT ON TABLE public.analytics_live_feed_minute_rollup TO anon;

-- Ensure execute permissions on related RPCs
GRANT EXECUTE ON FUNCTION public.get_creator_rollup_analytics TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_creator_rollup_analytics TO anon;

GRANT EXECUTE ON FUNCTION public.get_creator_rollup_summary TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_creator_rollup_summary TO anon;

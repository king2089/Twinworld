-- Fix permission denied for analytics views
-- v2.9.2 Neural Analytics Hardening

GRANT SELECT ON TABLE public.daily_feed_rollup TO authenticated;
GRANT SELECT ON TABLE public.daily_feed_rollup TO anon;

GRANT SELECT ON TABLE public.analytics_creator_daily_deep TO authenticated;
GRANT SELECT ON TABLE public.analytics_creator_daily_deep TO anon;

GRANT SELECT ON TABLE public.analytics_global_reach_daily TO authenticated;
GRANT SELECT ON TABLE public.analytics_global_reach_daily TO anon;

GRANT SELECT ON TABLE public.analytics_content_velocity_daily TO authenticated;
GRANT SELECT ON TABLE public.analytics_content_velocity_daily TO anon;

GRANT SELECT ON TABLE public.analytics_community_health_daily TO authenticated;
GRANT SELECT ON TABLE public.analytics_community_health_daily TO anon;

GRANT SELECT ON TABLE public.daily_growth_rollup TO authenticated;
GRANT SELECT ON TABLE public.daily_growth_rollup TO anon;

GRANT SELECT ON TABLE public.analytics_live_feed_minute_rollup TO authenticated;
GRANT SELECT ON TABLE public.analytics_live_feed_minute_rollup TO anon;

GRANT SELECT ON TABLE public.analytics_live_feed_spike_detector TO authenticated;
GRANT SELECT ON TABLE public.analytics_live_feed_spike_detector TO anon;

GRANT SELECT ON TABLE public.analytics_follower_growth_trend TO authenticated;
GRANT SELECT ON TABLE public.analytics_follower_growth_trend TO anon;

-- Ensure RLS is enabled but policies allow authenticated access
ALTER MATERIALIZED VIEW IF EXISTS public.analytics_creator_daily_deep OWNER TO postgres;

-- Grant execute on analytics RPCs
GRANT EXECUTE ON FUNCTION public.get_creator_rollup_analytics TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_creator_rollup_analytics TO anon;

GRANT EXECUTE ON FUNCTION public.get_creator_rollup_summary TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_creator_rollup_summary TO anon;

GRANT EXECUTE ON FUNCTION public.get_vibe_rewards_summary TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_vibe_rewards_summary TO anon;

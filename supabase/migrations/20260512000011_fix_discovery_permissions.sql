-- Fix permission denied for rising creators function
GRANT EXECUTE ON FUNCTION public.get_rising_creators_by_category TO anon, authenticated;

-- Ensure discovery feed function also has correct permissions
GRANT EXECUTE ON FUNCTION public.get_discovery_feed TO anon, authenticated;

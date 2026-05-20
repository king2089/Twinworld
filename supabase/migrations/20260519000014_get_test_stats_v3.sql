-- Force seed the gamer_stats row for twinworld
INSERT INTO public.gamer_stats (user_id, current_balance, total_views, total_likes)
VALUES ('6c845bf5-cccf-4f3e-a155-8b8c60cab073', 100.00, 0, 0)
ON CONFLICT (user_id) DO UPDATE SET current_balance = 100.00;

-- Define a new function name get_test_stats_v3 to bypass schema caches
CREATE OR REPLACE FUNCTION public.get_test_stats_v3(p_user_id uuid)
RETURNS json AS $$
DECLARE
    v_blogger_balance decimal(12,2);
    v_gamer_balance decimal(12,2);
    v_coins int;
    v_earnings decimal(12,2);
    v_blogger_exists boolean;
    v_gamer_exists boolean;
BEGIN
    SELECT EXISTS(SELECT 1 FROM public.blogger_stats WHERE user_id = p_user_id) INTO v_blogger_exists;
    SELECT EXISTS(SELECT 1 FROM public.gamer_stats WHERE user_id = p_user_id) INTO v_gamer_exists;

    SELECT current_balance INTO v_blogger_balance FROM public.blogger_stats WHERE user_id = p_user_id;
    SELECT current_balance INTO v_gamer_balance FROM public.gamer_stats WHERE user_id = p_user_id;
    SELECT coins, earnings INTO v_coins, v_earnings FROM public.profiles WHERE id = p_user_id;

    RETURN json_build_object(
        'blogger_balance', v_blogger_balance,
        'gamer_balance', v_gamer_balance,
        'coins', v_coins,
        'earnings', v_earnings,
        'blogger_exists', v_blogger_exists,
        'gamer_exists', v_gamer_exists
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION public.get_test_stats_v3(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_test_stats_v3(uuid) TO anon;

NOTIFY pgrst, 'reload schema';

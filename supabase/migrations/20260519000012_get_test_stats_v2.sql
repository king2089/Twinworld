-- Update get_test_stats to return raw values and existence flags
CREATE OR REPLACE FUNCTION public.get_test_stats(p_user_id uuid)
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

NOTIFY pgrst, 'reload schema';

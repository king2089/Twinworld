-- Create a secure debug function to inspect test user balances without RLS restrictions
CREATE OR REPLACE FUNCTION public.get_test_stats(p_user_id uuid)
RETURNS json AS $$
DECLARE
    v_blogger_balance decimal(12,2);
    v_gamer_balance decimal(12,2);
    v_coins int;
    v_earnings decimal(12,2);
BEGIN
    SELECT current_balance INTO v_blogger_balance FROM public.blogger_stats WHERE user_id = p_user_id;
    SELECT current_balance INTO v_gamer_balance FROM public.gamer_stats WHERE user_id = p_user_id;
    SELECT coins, earnings INTO v_coins, v_earnings FROM public.profiles WHERE id = p_user_id;

    RETURN json_build_object(
        'blogger_balance', COALESCE(v_blogger_balance, 0.00),
        'gamer_balance', COALESCE(v_gamer_balance, 0.00),
        'coins', COALESCE(v_coins, 0),
        'earnings', COALESCE(v_earnings, 0.00)
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant execution rights
GRANT EXECUTE ON FUNCTION public.get_test_stats(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_test_stats(uuid) TO anon;

NOTIFY pgrst, 'reload schema';

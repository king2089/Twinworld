CREATE OR REPLACE FUNCTION public.set_gamer_balance_direct(p_user_id uuid, p_amount decimal)
RETURNS void AS $$
BEGIN
    UPDATE public.gamer_stats SET current_balance = p_amount WHERE user_id = p_user_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION public.set_gamer_balance_direct(uuid, decimal) TO authenticated;
GRANT EXECUTE ON FUNCTION public.set_gamer_balance_direct(uuid, decimal) TO anon;

NOTIFY pgrst, 'reload schema';

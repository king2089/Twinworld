CREATE OR REPLACE FUNCTION public.debug_all_gamer_stats()
RETURNS json AS $$
DECLARE
    v_rows json;
BEGIN
    SELECT json_agg(json_build_object(
        'user_id', user_id,
        'current_balance', current_balance,
        'total_views', total_views,
        'total_likes', total_likes
    )) INTO v_rows
    FROM public.gamer_stats;

    RETURN COALESCE(v_rows, '[]'::json);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION public.debug_all_gamer_stats() TO authenticated;
GRANT EXECUTE ON FUNCTION public.debug_all_gamer_stats() TO anon;

NOTIFY pgrst, 'reload schema';

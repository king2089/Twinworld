CREATE OR REPLACE FUNCTION public.list_gamer_triggers()
RETURNS json AS $$
DECLARE
    v_triggers json;
BEGIN
    SELECT json_agg(json_build_object(
        'trigger_name', tgname,
        'trigger_type', tgtype,
        'function_name', proname
    )) INTO v_triggers
    FROM pg_trigger t
    JOIN pg_class c ON c.oid = t.tgrelid
    JOIN pg_proc p ON p.oid = t.tgfoid
    WHERE c.relname = 'gamer_stats';

    RETURN COALESCE(v_triggers, '[]'::json);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION public.list_gamer_triggers() TO authenticated;
GRANT EXECUTE ON FUNCTION public.list_gamer_triggers() TO anon;

NOTIFY pgrst, 'reload schema';

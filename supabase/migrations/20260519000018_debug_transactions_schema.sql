CREATE OR REPLACE FUNCTION public.debug_transactions_schema()
RETURNS json AS $$
DECLARE
    v_columns json;
    v_constraints json;
BEGIN
    -- Get columns
    SELECT json_agg(json_build_object(
        'column_name', column_name,
        'data_type', data_type,
        'is_nullable', is_nullable
    )) INTO v_columns
    FROM information_schema.columns
    WHERE table_name = 'transactions';

    -- Get check constraints
    SELECT json_agg(json_build_object(
        'constraint_name', conname,
        'constraint_definition', pg_get_constraintdef(oid)
    )) INTO v_constraints
    FROM pg_constraint
    WHERE conrelid = 'public.transactions'::regclass;

    RETURN json_build_object(
        'columns', COALESCE(v_columns, '[]'::json),
        'constraints', COALESCE(v_constraints, '[]'::json)
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION public.debug_transactions_schema() TO authenticated;
GRANT EXECUTE ON FUNCTION public.debug_transactions_schema() TO anon;

NOTIFY pgrst, 'reload schema';

-- v3.2.1: Neural Reset Bridge Permission Hotfix
-- Forcefully restores execution rights for the conversational password reset function to anon and authenticated roles.

GRANT EXECUTE ON FUNCTION public.reset_password_neural_bridge(TEXT, TEXT) TO anon;
GRANT EXECUTE ON FUNCTION public.reset_password_neural_bridge(TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.reset_password_neural_bridge(TEXT, TEXT) TO service_role;

-- Force PostgREST to reload schema and reflect updated permissions
NOTIFY pgrst, 'reload schema';

-- Grants + schema reload after withdraw_blogger_earnings (defined in 20260521000005).

GRANT EXECUTE ON FUNCTION public.withdraw_blogger_earnings(uuid, decimal, text, decimal) TO authenticated;
GRANT EXECUTE ON FUNCTION public.withdraw_blogger_earnings(uuid, decimal, text, decimal) TO anon;
GRANT EXECUTE ON FUNCTION public.withdraw_blogger_earnings(uuid, decimal, text, decimal, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.withdraw_blogger_earnings(uuid, decimal, text, decimal, text) TO service_role;

NOTIFY pgrst, 'reload schema';

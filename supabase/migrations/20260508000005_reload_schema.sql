-- Reload PostgREST schema cache to recognize new tables like wallet_transactions
NOTIFY pgrst, 'reload schema';

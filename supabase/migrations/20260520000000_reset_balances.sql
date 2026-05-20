-- Reset balances for TwinCredit and Wallet to 0
UPDATE public.profiles 
SET coins = 0, 
    story_ai_earnings = 0.00, 
    ad_manifest_count = 0;

UPDATE public.blogger_stats 
SET current_balance = 0.00;

UPDATE public.gamer_stats 
SET current_balance = 0.00;

-- Clean up transaction tables to match the fresh balances
TRUNCATE TABLE public.transactions CASCADE;
TRUNCATE TABLE public.wallet_transactions CASCADE;

NOTIFY pgrst, 'reload schema';

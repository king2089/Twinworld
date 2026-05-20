-- Update gamer stats balance for twinworld to enable payout testing
UPDATE public.gamer_stats 
SET current_balance = 100.00 
WHERE user_id = '6c845bf5-cccf-4f3e-a155-8b8c60cab073';

NOTIFY pgrst, 'reload schema';

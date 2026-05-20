-- Seed blogger stats and gamer stats for test users to enable instant cashout and wallet testing
INSERT INTO public.blogger_stats (user_id, total_views, total_likes, total_shares, total_comments, current_balance, pending_payouts)
VALUES 
  ('6c845bf5-cccf-4f3e-a155-8b8c60cab073', 1000, 500, 200, 100, 150.00, 0.00),
  ('67fce799-c7a1-4f44-9e14-79070fb110b8', 2500, 1200, 400, 250, 320.50, 0.00)
ON CONFLICT (user_id) DO UPDATE SET
  current_balance = EXCLUDED.current_balance,
  total_views = EXCLUDED.total_views;

INSERT INTO public.gamer_stats (user_id, total_views, total_likes, total_comments, current_balance)
VALUES 
  ('6c845bf5-cccf-4f3e-a155-8b8c60cab073', 800, 400, 80, 75.00),
  ('67fce799-c7a1-4f44-9e14-79070fb110b8', 1500, 750, 150, 125.00)
ON CONFLICT (user_id) DO UPDATE SET
  current_balance = EXCLUDED.current_balance;

NOTIFY pgrst, 'reload schema';

-- Upgrade bank accounts table for security
ALTER TABLE public.creator_bank_accounts 
ADD COLUMN IF NOT EXISTS last4 text,
ADD COLUMN IF NOT EXISTS stripe_payment_method_id text;

-- Optional: Drop plain text sensitive columns if moving to full Stripe integration
-- ALTER TABLE public.creator_bank_accounts DROP COLUMN routing_number;
-- ALTER TABLE public.creator_bank_accounts DROP COLUMN account_number;

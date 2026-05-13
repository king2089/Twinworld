-- Add last4 column to creator_bank_accounts for secure display
ALTER TABLE IF EXISTS public.creator_bank_accounts 
ADD COLUMN IF NOT EXISTS last4 text;

-- Update existing records if any (optional, usually empty for now)
-- UPDATE public.creator_bank_accounts SET last4 = right(account_number, 4) WHERE last4 IS NULL;

-- Enable RLS for the new column (should be covered by table-level RLS, but double check)
-- No changes needed to policies as they cover the whole row.

-- Create table for creator bank accounts
CREATE TABLE IF NOT EXISTS public.creator_bank_accounts (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    account_name text NOT NULL,
    routing_number text NOT NULL,
    account_number text NOT NULL,
    bank_name text,
    created_at timestamptz DEFAULT now(),
    updated_at timestamptz DEFAULT now(),
    UNIQUE(user_id)
);

-- Enable RLS
ALTER TABLE public.creator_bank_accounts ENABLE ROW LEVEL SECURITY;

-- Policies
CREATE POLICY "Users can view their own bank account" 
ON public.creator_bank_accounts FOR SELECT 
USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own bank account" 
ON public.creator_bank_accounts FOR INSERT 
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own bank account" 
ON public.creator_bank_accounts FOR UPDATE 
USING (auth.uid() = user_id);

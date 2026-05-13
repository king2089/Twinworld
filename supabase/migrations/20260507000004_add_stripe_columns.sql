-- Add Stripe Connect columns to profiles
ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS stripe_connect_id text,
ADD COLUMN IF NOT EXISTS payouts_enabled boolean DEFAULT false;

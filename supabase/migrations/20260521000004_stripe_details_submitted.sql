ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS stripe_details_submitted boolean DEFAULT false;

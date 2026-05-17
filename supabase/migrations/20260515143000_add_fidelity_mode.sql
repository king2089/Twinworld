-- Add Fidelity Mode to Profiles
ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS fidelity_mode TEXT DEFAULT 'balanced';

-- Enforce constraints
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS fidelity_mode_check;
ALTER TABLE public.profiles ADD CONSTRAINT fidelity_mode_check CHECK (fidelity_mode IN ('performance', 'balanced', 'fidelity'));

-- Notify PostgREST to reload schema
NOTIFY pgrst, 'reload schema';

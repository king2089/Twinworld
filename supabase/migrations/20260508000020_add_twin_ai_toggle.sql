-- Add Twin AI Toggle to Profiles
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS twin_ai_enabled boolean DEFAULT true;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS custom_menu_config jsonb DEFAULT '[]'::jsonb;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS command_center_onboarded boolean DEFAULT false;

-- Notify PostgREST to reload schema
NOTIFY pgrst, 'reload schema';

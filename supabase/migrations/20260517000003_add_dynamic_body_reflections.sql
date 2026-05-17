-- Hardening Rendering Settings
-- Add dynamic body reflections to settings

ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS dynamic_body_reflections BOOLEAN DEFAULT FALSE;

COMMENT ON COLUMN public.profiles.dynamic_body_reflections IS 'Controls dynamic real-time body reflections in the graphics pipeline.';

-- Notify PostgREST to reload schema
NOTIFY pgrst, 'reload schema';

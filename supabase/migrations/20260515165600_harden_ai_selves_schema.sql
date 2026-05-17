-- --- AI SELVES SCHEMA HARDENING v2.9.5 ---
-- Adds support for tracking neural training datasets.

ALTER TABLE public.ai_selves 
ADD COLUMN IF NOT EXISTS training_images TEXT[] DEFAULT '{}';

COMMENT ON COLUMN public.ai_selves.training_images IS 'Array of storage paths in the training_data bucket used for synthesis.';

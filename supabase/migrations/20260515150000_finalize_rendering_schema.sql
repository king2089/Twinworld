-- Finalize Rendering Schema for Twin World v2.9.5 Production
-- Unifying column names and enforcing rigid constraints for the Neural Registry

-- 1. Manifest Columns with Correct Suffixes
ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS fidelity_mode TEXT DEFAULT 'balanced',
ADD COLUMN IF NOT EXISTS rendering_quality TEXT DEFAULT 'medium',
ADD COLUMN IF NOT EXISTS light_up_moments BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS ray_tracing_enabled BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS ui_depth_enabled BOOLEAN DEFAULT TRUE,
ADD COLUMN IF NOT EXISTS realistic_glow_enabled BOOLEAN DEFAULT TRUE,
ADD COLUMN IF NOT EXISTS spatial_ui_enabled BOOLEAN DEFAULT TRUE,
ADD COLUMN IF NOT EXISTS fps_limit INTEGER DEFAULT 60;

-- 2. Data Migration: Copy legacy values to new standardized columns if they exist
DO $$ 
BEGIN 
    -- Copy realistic_glow -> realistic_glow_enabled
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='profiles' AND column_name='realistic_glow') THEN
        UPDATE public.profiles SET realistic_glow_enabled = realistic_glow WHERE realistic_glow_enabled IS NULL;
    END IF;
    
    -- Copy ui_depth_3d -> ui_depth_enabled
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='profiles' AND column_name='ui_depth_3d') THEN
        UPDATE public.profiles SET ui_depth_enabled = ui_depth_3d WHERE ui_depth_enabled IS NULL;
    END IF;
END $$;

-- 3. Cleanup: Drop legacy/redundant columns
ALTER TABLE public.profiles DROP COLUMN IF EXISTS realistic_glow;
ALTER TABLE public.profiles DROP COLUMN IF EXISTS ui_depth_3d;
ALTER TABLE public.profiles DROP COLUMN IF EXISTS performance_mode;

-- 4. Enforce Rigid Constraints for Neural Registry Parity
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS fidelity_mode_check;
ALTER TABLE public.profiles ADD CONSTRAINT fidelity_mode_check CHECK (fidelity_mode IN ('performance', 'balanced', 'fidelity'));

ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS rendering_quality_check;
ALTER TABLE public.profiles ADD CONSTRAINT rendering_quality_check CHECK (rendering_quality IN ('low', 'medium', 'high', 'ultra_4k'));

ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS fps_limit_check;
ALTER TABLE public.profiles ADD CONSTRAINT fps_limit_check CHECK (fps_limit IN (30, 60, 90, 120));

-- 5. Documentation
COMMENT ON COLUMN profiles.fidelity_mode IS 'Preset-based graphics configuration (Performance, Balanced, Fidelity).';
COMMENT ON COLUMN profiles.rendering_quality IS 'Hard-coded rendering tier for the Spectral Engine v2.';
COMMENT ON COLUMN profiles.light_up_moments IS 'Enables cinematic edge-glow aura in the Command Hub.';

-- 6. Signal Schema Manifestation
NOTIFY pgrst, 'reload schema';

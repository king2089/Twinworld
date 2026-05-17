-- Hardening Hub Settings & Rendering Manifest
-- Aligning Production Schema with Twin World 2.0 Command Hub

-- Manifesting Advanced Rendering Nodes
ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS light_up_moments BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS ray_tracing_enabled BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS ui_depth_enabled BOOLEAN DEFAULT TRUE,
ADD COLUMN IF NOT EXISTS realistic_glow_enabled BOOLEAN DEFAULT TRUE,
ADD COLUMN IF NOT EXISTS spatial_ui_enabled BOOLEAN DEFAULT TRUE,
ADD COLUMN IF NOT EXISTS rendering_quality TEXT DEFAULT 'high';

-- Documentation for Neural Registry Synchronization
COMMENT ON COLUMN profiles.light_up_moments IS 'Controls the multi-color glow aura around the Command Hub 2.0 edges.';
COMMENT ON COLUMN profiles.rendering_quality IS 'High-level rendering tier for the spectral engine (low, medium, high).';
COMMENT ON COLUMN profiles.spatial_ui_enabled IS 'Enables the 3D interaction layer in the neural interface.';

-- Ensure custom_menu_config is initialized for existing users
UPDATE public.profiles SET custom_menu_config = '[]'::jsonb WHERE custom_menu_config IS NULL;

-- Notify PostgREST to reload schema
NOTIFY pgrst, 'reload schema';

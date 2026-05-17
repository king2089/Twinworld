-- Hardening Aura Settings & Neural Rhythm
-- Aligning Production Schema with Spectral v2.0 Upgrades

-- Manifesting Granular Customization Nodes
ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS aura_intensity_val NUMERIC DEFAULT 0.5,
ADD COLUMN IF NOT EXISTS pulse_speed_val NUMERIC DEFAULT 1000;

-- Documentation for Neural Registry Synchronization
COMMENT ON COLUMN profiles.aura_intensity_val IS 'Granular intensity control (0.0 to 1.0) for the high-fidelity edge glow.';
COMMENT ON COLUMN profiles.pulse_speed_val IS 'Neural rhythm frequency in milliseconds (500ms to 5000ms).';

-- Notify PostgREST to reload schema
NOTIFY pgrst, 'reload schema';

-- Command Hub aura customization columns (secondary core, particles, audio reactive)
ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS secondary_vibe_color TEXT DEFAULT '#00CCFF',
ADD COLUMN IF NOT EXISTS aura_particles_enabled BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS audio_reactive_aura BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS ghost_mode BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS owner_badge BOOLEAN DEFAULT FALSE;

COMMENT ON COLUMN public.profiles.secondary_vibe_color IS 'Secondary gradient color for neural aura ring in Command Hub.';
COMMENT ON COLUMN public.profiles.aura_particles_enabled IS 'Shows particle overlay on aura preview.';
COMMENT ON COLUMN public.profiles.audio_reactive_aura IS 'Pulses aura scale with audio when enabled.';

NOTIFY pgrst, 'reload schema';

-- Twin World Cam Hub 2.0: Next-Gen Dimensional Hardening
-- Version: 2.9.5 [SENTIENT]

-- 1. Enhance Live Streams with Dimensional Config
ALTER TABLE live_streams 
ADD COLUMN IF NOT EXISTS feature_config JSONB DEFAULT '{}'::jsonb,
ADD COLUMN IF NOT EXISTS aesthetic_vibe TEXT DEFAULT 'NEURAL';

-- 2. Enhance Videos with Lens Metadata
ALTER TABLE videos
ADD COLUMN IF NOT EXISTS lens_metadata JSONB DEFAULT '{}'::jsonb,
ADD COLUMN IF NOT EXISTS captured_at_version TEXT DEFAULT '2.9.5';

-- 3. Create Lens Registry for Social Synergy
CREATE TABLE IF NOT EXISTS neural_lenses (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL,
    slug TEXT UNIQUE NOT NULL,
    category TEXT DEFAULT 'GENERAL',
    config JSONB DEFAULT '{}'::jsonb,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT now()
);

-- 4. Manifest Initial Lenses
INSERT INTO neural_lenses (name, slug, category, config)
VALUES 
    ('Normal Lens', 'none', 'BASIC', '{"intensity": 0}'),
    ('Neon Link', 'neon', 'ATMOSPHERE', '{"intensity": 0.8, "glow": "#00CCFF"}'),
    ('Dream Manifest', 'dream', 'ATMOSPHERE', '{"intensity": 0.9, "glow": "#FF3399"}'),
    ('Mono Neural', 'mono', 'CORE', '{"saturation": 0}'),
    ('Glitch Frequency', 'glitch', 'EFFECT', '{"distortion": 0.5}')
ON CONFLICT (slug) DO NOTHING;

-- 5. RLS Hardening for Lens Registry
ALTER TABLE neural_lenses ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Lenses are public" ON neural_lenses
    FOR SELECT USING (true);

-- 6. Dimension Pulse for Analytics Parity
INSERT INTO system_logs (event_type, metadata)
VALUES ('SYSTEM_UPGRADE', '{"target_version": "2.9.5", "manifest": "Cam Hub 2.0"}');

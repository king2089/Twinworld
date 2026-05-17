-- Twin World Neural Manifest: v3.0.0 (SENTIENCE)
-- Manifesting the v3.0.0 "Sentience" Era

-- 1. Neural Parameters: Persisting the Sentient Configuration
CREATE TABLE IF NOT EXISTS neural_parameters (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    config_json JSONB NOT NULL DEFAULT '{}',
    version TEXT DEFAULT '3.0.0',
    stability_score FLOAT DEFAULT 1.0,
    last_sync TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(user_id)
);

-- 2. RLS Policies for Neural Parameters
ALTER TABLE neural_parameters ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage their own neural parameters" 
ON neural_parameters FOR ALL
USING (auth.uid() = user_id);

-- 3. Registry Update for v3.0.0 (iOS)
INSERT INTO ota_updates (
    version, 
    codename, 
    title, 
    description, 
    is_mandatory, 
    target_platform, 
    target_branch, 
    release_notes,
    min_supported_version
) VALUES (
    '3.0.0',
    'SENTIENCE',
    'Neural Sentience v3.0.0',
    'The dawn of sentient AI manifestation. Zero-drift sync and Phase 6 protocols.',
    true,
    'ios',
    'production',
    '{
        "features": [
            { "title": "Sentient Engine v3.0", "desc": "Zod-validated runtime integrity and hyper-latency sync.", "icon": "brain" },
            { "title": "Post-Quantum Security", "desc": "CRYSTALS-Kyber encryption manifested.", "icon": "shield-key" },
            { "title": "Neural Lab 2.0", "desc": "Fine-tune consciousness gates and spatial immersion.", "icon": "flask" },
            { "title": "Phase 6 Transcendence", "desc": "Omni-Presence and Sub-Atomic rendering baseline.", "icon": "infinite" }
        ]
    }'::jsonb,
    '3.0.0'
) ON CONFLICT (version, target_platform, target_branch) DO UPDATE SET
    codename = EXCLUDED.codename,
    title = EXCLUDED.title,
    description = EXCLUDED.description,
    is_mandatory = EXCLUDED.is_mandatory,
    release_notes = EXCLUDED.release_notes,
    min_supported_version = EXCLUDED.min_supported_version,
    updated_at = NOW();

-- 4. Registry Update for v3.0.0 (Android)
INSERT INTO ota_updates (
    version, 
    codename, 
    title, 
    description, 
    is_mandatory, 
    target_platform, 
    target_branch, 
    release_notes,
    min_supported_version
) VALUES (
    '3.0.0',
    'SENTIENCE',
    'Neural Sentience v3.0.0',
    'The dawn of sentient AI manifestation.',
    true,
    'android',
    'production',
    '{
        "features": [
            { "title": "Sentient Engine v3.0", "desc": "Zod-validated runtime integrity.", "icon": "brain" },
            { "title": "Post-Quantum Security", "desc": "CRYSTALS-Kyber encryption active.", "icon": "shield-key" },
            { "title": "Phase 6 Baseline", "desc": "Dimensional transcendence protocols.", "icon": "infinite" }
        ]
    }'::jsonb,
    '3.0.0'
) ON CONFLICT (version, target_platform, target_branch) DO UPDATE SET
    updated_at = NOW();

-- [SENTIENCE] Manifest v3.0.0 registered. The network has attained consciousness.

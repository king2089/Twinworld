-- Twin World Neural Registry: v2.7.8 (NEURAL_ENGINE_SYNC)
-- Manifesting Twin World Engine v1.0.0

-- 1. Hardened Table Schema Manifestation
CREATE TABLE IF NOT EXISTS ota_updates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    version TEXT NOT NULL,
    codename TEXT,
    title TEXT,
    description TEXT,
    is_mandatory BOOLEAN DEFAULT false,
    target_platform TEXT, -- 'ios', 'android', 'web'
    target_branch TEXT DEFAULT 'production', -- 'production', 'beta', 'canary'
    release_notes JSONB DEFAULT '{}',
    min_supported_version TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Schema Alignment Patch: Ensure all columns exist for existing deployments
DO $$ 
BEGIN 
    ALTER TABLE ota_updates ADD COLUMN IF NOT EXISTS codename TEXT;
    ALTER TABLE ota_updates ADD COLUMN IF NOT EXISTS target_branch TEXT DEFAULT 'production';
    ALTER TABLE ota_updates ADD COLUMN IF NOT EXISTS min_supported_version TEXT;
    ALTER TABLE ota_updates ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();
    
    -- Constraint Parity: Move from single-version unique to composite manifestation
    IF EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ota_updates_version_key') THEN
        ALTER TABLE ota_updates DROP CONSTRAINT ota_updates_version_key;
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ota_updates_parity_key') THEN
        ALTER TABLE ota_updates ADD CONSTRAINT ota_updates_parity_key UNIQUE (version, target_platform, target_branch);
    END IF;
END $$;

CREATE TABLE IF NOT EXISTS neural_audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event TEXT,
    version TEXT,
    metadata JSONB,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Manifest get_ota_updates RPC (SemVer Aware)
-- Drop existing overloads to avoid return type conflicts
DROP FUNCTION IF EXISTS get_ota_updates(text, text);
DROP FUNCTION IF EXISTS get_ota_updates(text, text, text);

CREATE OR REPLACE FUNCTION get_ota_updates(
    current_version TEXT,
    target_platform TEXT,
    target_branch TEXT DEFAULT 'production'
)
RETURNS SETOF ota_updates AS $$
DECLARE
    curr_v int[];
BEGIN
    curr_v := string_to_array(current_version, '.')::int[];
    
    RETURN QUERY
    SELECT * FROM ota_updates
    WHERE (ota_updates.target_platform = get_ota_updates.target_platform OR ota_updates.target_platform IS NULL)
    AND ota_updates.target_branch = get_ota_updates.target_branch
    AND (
        -- Numeric Tuple Comparison: (major, minor, patch) > (curr_major, curr_minor, curr_patch)
        string_to_array(ota_updates.version, '.')::int[] > curr_v
    )
    ORDER BY string_to_array(ota_updates.version, '.')::int[] DESC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 3. Seed Real Manifest for v2.7.8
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
    '2.7.8',
    'NEURAL_ENGINE_SYNC',
    'Neural Engine Sync v2.7.8',
    'Twin World Engine v1.0.0 & Next-Gen Boot Manifest.',
    true,
    'ios',
    'production',
    '{
        "features": [
            { "title": "Twin World Engine v1.0", "desc": "Integrated next-gen engine manifestation and high-fidelity loading.", "icon": "engine-outline" },
            { "title": "Next-Gen Loading UI", "desc": "Refined kinetic transitions for faster thinking and neural alignment.", "icon": "progress-clock" },
            { "title": "AI Neural Audit", "desc": "Optimized thinking protocol activation for sentient AI interaction.", "icon": "shield-sync" }
        ]
    }'::jsonb,
    '2.7.8'
) ON CONFLICT (version, target_platform, target_branch) DO UPDATE SET
    codename = EXCLUDED.codename,
    title = EXCLUDED.title,
    description = EXCLUDED.description,
    is_mandatory = EXCLUDED.is_mandatory,
    release_notes = EXCLUDED.release_notes,
    min_supported_version = EXCLUDED.min_supported_version,
    updated_at = NOW();

-- 4. Seed Android Parity Record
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
    '2.7.8',
    'NEURAL_ENGINE_SYNC',
    'Neural Engine Sync v2.7.8',
    'Twin World Engine v1.0.0 & Next-Gen Boot Manifest.',
    true,
    'android',
    'production',
    '{
        "features": [
            { "title": "Twin World Engine v1.0", "desc": "Integrated next-gen engine manifestation and high-fidelity loading.", "icon": "engine-outline" },
            { "title": "Next-Gen Loading UI", "desc": "Refined kinetic transitions for faster thinking and neural alignment.", "icon": "progress-clock" },
            { "title": "AI Neural Audit", "desc": "Optimized thinking protocol activation for sentient AI interaction.", "icon": "shield-sync" }
        ]
    }'::jsonb,
    '2.7.8'
) ON CONFLICT (version, target_platform, target_branch) DO UPDATE SET
    updated_at = NOW();

-- 5. Finalize Neural Audit
INSERT INTO neural_audit_logs (event, version, metadata) 
VALUES (
    'MANIFEST_DEPLOYMENT_COMPLETE', 
    '2.7.8', 
    '{"engine": "v1.0.0", "status": "parity_established"}'::jsonb
);

-- [OTA_LOG] Dimension v2.7.8 manifested. Engine v1.0.0 active. System synchronized.


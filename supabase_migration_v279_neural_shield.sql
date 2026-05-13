-- Twin World Neural Security Manifest: v2.7.9 (NEURAL_SHIELD)
-- Manifesting AI-Driven Threat Neutralization

-- 1. Security Logs: Tracking Neural Drift and Handshakes
CREATE TABLE IF NOT EXISTS security_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    status TEXT NOT NULL, -- 'SECURE', 'SUSPICIOUS', 'THREAT_NEUTRALIZED'
    risk_score INTEGER DEFAULT 0,
    metadata JSONB DEFAULT '{}',
    reason TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Indexing for fast Neural Audits
CREATE INDEX IF NOT EXISTS idx_security_logs_user_id ON security_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_security_logs_created_at ON security_logs(created_at DESC);

-- 3. RLS Policies: Ensure users can only see their own security manifest
ALTER TABLE security_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own security logs" 
ON security_logs FOR SELECT 
USING (auth.uid() = user_id);

-- 4. Registry Update for v2.7.9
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
    '2.7.9',
    'NEURAL_SHIELD',
    'Neural Shield v2.7.9',
    'AI-Powered Identity Protection & Sentinel Dashboard.',
    true,
    'ios',
    'production',
    '{
        "features": [
            { "title": "Neural Shield v1.0", "desc": "AI-driven security & Sentinel hub.", "icon": "shield-lock" },
            { "title": "Hardware Baseline", "desc": "4GB+ RAM required for Neural Parity.", "icon": "memory" },
            { "title": "Sentinel Dashboard", "desc": "Real-time security risk scoring.", "icon": "monitor-dashboard" },
            { "title": "Neural Handshake", "desc": "Sentient verification enabled.", "icon": "handshake" }
        ]
    }'::jsonb,
    '2.7.9'
) ON CONFLICT (version, target_platform, target_branch) DO UPDATE SET
    codename = EXCLUDED.codename,
    title = EXCLUDED.title,
    description = EXCLUDED.description,
    is_mandatory = EXCLUDED.is_mandatory,
    release_notes = EXCLUDED.release_notes,
    min_supported_version = EXCLUDED.min_supported_version,
    updated_at = NOW();

-- Android Parity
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
    '2.7.9',
    'NEURAL_SHIELD',
    'Neural Shield v2.7.9',
    'AI-Powered Identity Protection & Sentinel Dashboard.',
    true,
    'android',
    'production',
    '{
        "features": [
            { "title": "Neural Shield v1.0", "desc": "AI-driven login auditing and threat detection.", "icon": "shield-lock" },
            { "title": "Sentinel Dashboard", "desc": "Real-time security risk scoring and guard status.", "icon": "monitor-dashboard" },
            { "title": "Neural Handshake", "desc": "Adaptive sentient verification for suspicious activity.", "icon": "handshake" }
        ]
    }'::jsonb,
    '2.7.9'
) ON CONFLICT (version, target_platform, target_branch) DO UPDATE SET
    updated_at = NOW();

-- [NEURAL_SHIELD] Dimension v2.7.9 manifested. Sentinel active. User data hardened.

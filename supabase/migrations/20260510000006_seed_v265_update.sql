-- Seed Manifest for v2.6.5 (NEURAL_PARITY)
-- This ensures the OTA engine detects the latest stability fix.

INSERT INTO public.system_updates (
    version,
    platform,
    description,
    release_notes,
    is_mandatory,
    download_url
) VALUES (
    '2.6.5',
    'all',
    'Professional Camera alignment and Neural Feed stabilization.',
    '{
        "features": [
            {
                "title": "Camera Parity",
                "desc": "Hardware-level resolution alignment and aspect ratio correction.",
                "icon": "camera"
            },
            {
                "title": "Feed Stability",
                "desc": "Enhanced video unmuting and playback reactivity logic.",
                "icon": "pulse"
            },
            {
                "title": "Quantum Handshake",
                "desc": "Hardened version tracking with real-time registry synchronization.",
                "icon": "sync"
            }
        ]
    }'::jsonb,
    true,
    'https://expo.dev/artifacts/clover-v265'
) ON CONFLICT (version, platform) DO UPDATE SET
    description = EXCLUDED.description,
    release_notes = EXCLUDED.release_notes,
    is_mandatory = EXCLUDED.is_mandatory;

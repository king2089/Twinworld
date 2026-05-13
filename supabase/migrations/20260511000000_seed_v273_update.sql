-- Seed Manifest for v2.7.3 (NEURAL_INTEGRITY)
-- This ensures the OTA engine detects the latest stability fix.

INSERT INTO public.system_updates (
    version,
    title,
    description,
    release_notes,
    mandatory
) 
SELECT 
    '2.7.3',
    'NEURAL_INTEGRITY',
    'Performance & Thermal Optimization. Resolved native startup and battery overheating.',
    '{
        "features": [
            {
                "title": "Performance Pulse",
                "desc": "Optimized orbital menu kinetics and render threading.",
                "icon": "flash"
            },
            {
                "title": "Thermal Management",
                "desc": "Resolved background animation loops to prevent overheating.",
                "icon": "thermometer"
            },
            {
                "title": "Native Stability",
                "desc": "Hardened startup sequence and profile sync integrity.",
                "icon": "shield-check"
            }
        ]
    }'::jsonb,
    true
WHERE NOT EXISTS (
    SELECT 1 FROM public.system_updates WHERE version = '2.7.3'
);

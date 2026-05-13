-- 1. Cleanup Conflicting Beta/Legacy Manifests
DELETE FROM public.system_updates WHERE version LIKE 'v%';

-- 2. Seed v2.7.3 (Mandatory Baseline)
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
            {"title": "Performance Pulse", "desc": "Optimized orbital menu kinetics.", "icon": "flash"},
            {"title": "Thermal Management", "desc": "Resolved background animation loops.", "icon": "thermometer"},
            {"title": "Native Stability", "desc": "Hardened startup sequence.", "icon": "shield-check"}
        ]
    }'::jsonb,
    true
WHERE NOT EXISTS (SELECT 1 FROM public.system_updates WHERE version = '2.7.3');

-- 3. Seed v2.7.4 (Test Node)
INSERT INTO public.system_updates (
    version,
    title,
    description,
    release_notes,
    mandatory
) 
SELECT 
    '2.7.4',
    'TEST_HANDSHAKE',
    'Validation protocol for automated manifest discovery and kinetic transitions.',
    '{
      "features": [
        {"title": "Test Protocol", "desc": "Validating automated manifest discovery.", "icon": "shield-sync"},
        {"title": "Kinetic Check", "desc": "Verifying rocket-spin and orb transition parity.", "icon": "rocket-launch"},
        {"title": "Neural Sync", "desc": "Testing global propagation of test nodes.", "icon": "brain"}
      ]
    }'::jsonb,
    false
WHERE NOT EXISTS (SELECT 1 FROM public.system_updates WHERE version = '2.7.4');

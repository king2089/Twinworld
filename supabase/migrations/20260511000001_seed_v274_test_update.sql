-- v2.7.4 Test Update Manifest
-- Purpose: Validating the Software Update portal's audit and sync kinetics.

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
WHERE NOT EXISTS (
    SELECT 1 FROM public.system_updates WHERE version = '2.7.4'
);

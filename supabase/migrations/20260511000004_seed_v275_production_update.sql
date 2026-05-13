-- v2.7.5 Production Update Manifest (Enforced)
-- Purpose: Finalizing the Neural Synchronization architecture and enforcing mandatory parity.

-- 1. Ensure the manifest exists or update existing one to production specs
-- Using ON CONFLICT (version) to handle existing test nodes gracefully.
INSERT INTO public.system_updates (
    version, 
    title, 
    description,
    release_notes, 
    mandatory,
    published,
    platform,
    rollout_percentage
)
VALUES (
  '2.7.5',
  'NEURAL_SYNCHRONICITY',
  'Finalizing the OTA synchronization architecture with advanced SemVer parity and kinetic stability.',
  '{
    "features": [
      {"title": "Sync Hardening", "desc": "Resolved automated launch loops and session drift.", "icon": "shield-sync"},
      {"title": "Semantic Parity", "desc": "Advanced SemVer engine with suffix seniority support.", "icon": "identifier"},
      {"title": "Kinetic Polish", "desc": "Refined rocket-spin animations and haptic handshakes.", "icon": "rocket-launch"},
      {"title": "Neural Stability", "desc": "Optimized registry audit heartbeat.", "icon": "brain"}
    ]
  }'::jsonb,
  true,
  true,
  'all',
  100
)
ON CONFLICT (version) DO UPDATE SET
  title = EXCLUDED.title,
  description = EXCLUDED.description,
  release_notes = EXCLUDED.release_notes,
  mandatory = EXCLUDED.mandatory,
  published = EXCLUDED.published,
  platform = EXCLUDED.platform,
  rollout_percentage = EXCLUDED.rollout_percentage;

-- Notify postgrest to reload the schema cache
NOTIFY pgrst, 'reload schema';

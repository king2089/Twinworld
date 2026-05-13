-- Migration: Seed v2.7.7 'Neural Patch Sync' Update
-- Purpose: Manifesting the latest neural parity fixes and UI refinements.

INSERT INTO public.system_updates (
    version, 
    title, 
    description,
    release_notes, 
    mandatory,
    published,
    platform,
    rollout_percentage,
    branch
)
VALUES (
  '2.7.7',
  'NEURAL PATCH SYNC',
  'Critical parity stabilization for the Neural Perception engine. Resolves version drift and manifests high-fidelity synchronization feedback.',
  jsonb_build_object(
    'features', jsonb_build_array(
      jsonb_build_object(
        'title', 'PARITY LOCK',
        'desc', 'Strict manifest verification for zero-drift deployments.',
        'icon', 'shield-lock'
      ),
      jsonb_build_object(
        'title', 'KINETIC REFINEMENT',
        'desc', 'Polished dimensional transition sequences and haptic feedback.',
        'icon', 'flash'
      ),
      jsonb_build_object(
        'title', 'SYNC HEARTBEAT',
        'desc', 'Optimized registry audit pulse for sentient manifest tracking.',
        'icon', 'heart-pulse'
      )
    ),
    'technical_details', 'v2.7.7 Stable | Neural Parity Enforced | Dimensional Branching Active'
  ),
  true,
  true,
  'all',
  100,
  'production'
)
ON CONFLICT (version) DO UPDATE SET 
    title = EXCLUDED.title,
    description = EXCLUDED.description,
    release_notes = EXCLUDED.release_notes,
    mandatory = EXCLUDED.mandatory,
    published = EXCLUDED.published,
    branch = EXCLUDED.branch;

-- Refresh PostgREST to ensure the registry manifests immediately
NOTIFY pgrst, 'reload schema';

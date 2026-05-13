-- Migration: Seed v2.7.6 'Neural Perception' Update
-- Purpose: Manifesting the Smart AI synchronization node in the registry.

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
  '2.7.6',
  'NEURAL PERCEPTION',
  'Manifesting the next-gen Dimensional AI Audit. This release hardens the neural synchronization engine with sentient scan protocols and dimensional drift analysis.',
  jsonb_build_object(
    'features', jsonb_build_array(
      jsonb_build_object(
        'title', 'SENTIENT AI AUDIT',
        'desc', 'Integrated brain iconography and neural scanning for high-fidelity manifest verification.',
        'icon', 'brain'
      ),
      jsonb_build_object(
        'title', 'DIMENSIONAL DRIFT',
        'desc', 'Enhanced semantic parity analysis to ensure zero-drift deployments across all neural nodes.',
        'icon', 'molecule'
      ),
      jsonb_build_object(
        'title', 'KINETIC FLASH',
        'desc', 'Atmospheric dimensional transitions for a more immersive synchronization experience.',
        'icon', 'lightning-bolt'
      )
    ),
    'technical_details', 'RSA-4096 Signed | SemVer Hardened | Dimensional Branching Active'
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

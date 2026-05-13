-- Add Branching Support to System Updates
-- Purpose: Enabling Multi-Dimensional deployment (Production, Beta, Canary)

-- 1. Add branch column with default 'production'
ALTER TABLE public.system_updates 
ADD COLUMN IF NOT EXISTS branch text DEFAULT 'production';

-- 2. Create index for performant dimension branching
CREATE INDEX IF NOT EXISTS idx_system_updates_branch ON public.system_updates(branch);

-- 3. Update existing 2.7.5 to production branch
UPDATE public.system_updates SET branch = 'production' WHERE version = '2.7.5';

-- 4. Seed a Canary node for testing branching UI (Optional but helpful)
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
  '2.8.0-alpha',
  'QUANTUM_CANARY',
  'Experimental dimensional node for testing multi-branch synchronization.',
  '{"features": [{"title": "Branch Sync", "desc": "Experimental channel switching.", "icon": "source-branch"}]}'::jsonb,
  false,
  true,
  'all',
  100,
  'canary'
)
ON CONFLICT (version) DO UPDATE SET branch = EXCLUDED.branch;

-- 5. Hardening RPC to support branch filtering
CREATE OR REPLACE FUNCTION public.get_ota_updates(
  current_version text,
  target_platform text,
  target_branch text DEFAULT 'production'
)
RETURNS SETOF public.system_updates
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_curr integer[];
BEGIN
    -- Normalize current version to integer array for semantic comparison
    v_curr := string_to_array(regexp_replace(current_version, '-.*$', ''), '.')::integer[];
    
    -- Ensure 3 segments
    WHILE array_length(v_curr, 1) < 3 LOOP
        v_curr := v_curr || 0;
    END LOOP;

    RETURN QUERY
    SELECT *
    FROM public.system_updates
    WHERE published = true
      AND (platform = 'all' OR platform = target_platform)
      AND (branch = target_branch)
      AND (
        -- Case 1: Higher numeric version
        (string_to_array(regexp_replace(version, '-.*$', ''), '.')::integer[] > v_curr)
        OR 
        -- Case 2: Equal numeric version BUT target is stable and current is prerelease
        (
          string_to_array(regexp_replace(version, '-.*$', ''), '.')::integer[] = v_curr
          AND version NOT LIKE '%-%' -- target is stable
          AND current_version LIKE '%-%' -- current is prerelease
        )
      )
    ORDER BY 
      string_to_array(regexp_replace(version, '-.*$', ''), '.')::integer[] DESC,
      (version NOT LIKE '%-%') DESC -- Prefer stable over prerelease
    LIMIT 1;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_ota_updates(text, text, text) TO anon, authenticated;
NOTIFY pgrst, 'reload schema';

-- Migration: Consolidate & Harden Quantum Sync RPC
-- Purpose: Merges branching support and semantic versioning logic into a single robust function.

CREATE OR REPLACE FUNCTION public.get_ota_updates(
  current_version TEXT,
  target_platform TEXT,
  target_branch TEXT DEFAULT 'production'
)
RETURNS SETOF public.system_updates AS $$
DECLARE
    v_curr integer[];
BEGIN
    -- Normalize current version to 3 segments for numerical comparison
    v_curr := (string_to_array(regexp_replace(current_version, '-.*$', ''), '.')::int[] || '{0,0,0}'::int[])[1:3];
    
    RETURN QUERY
    SELECT *
    FROM public.system_updates
    WHERE 
        -- 1. Must be published
        (published = true)
        AND
        -- 2. Match platform or 'all'
        (platform = 'all' OR platform = target_platform)
        AND
        -- 3. Match the dimensional branch
        (branch = target_branch)
        AND
        -- 4. SemVer Logic:
        (
          -- Case A: Numeric version is strictly higher
          ((string_to_array(regexp_replace(version, '-.*$', ''), '.')::int[] || '{0,0,0}'::int[])[1:3] > v_curr)
          OR
          -- Case B: Numeric version is equal, but target is stable and current is pre-release
          (
            (string_to_array(regexp_replace(version, '-.*$', ''), '.')::int[] || '{0,0,0}'::int[])[1:3] = v_curr
            AND version !~ '-' AND current_version ~ '-'
          )
        )
    ORDER BY 
        (string_to_array(regexp_replace(version, '-.*$', ''), '.')::int[] || '{0,0,0}'::int[])[1:3] DESC,
        (version !~ '-') DESC, -- Prefer stable over prerelease
        created_at DESC
    LIMIT 1;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Re-grant permissions
GRANT EXECUTE ON FUNCTION public.get_ota_updates(TEXT, TEXT, TEXT) TO anon, authenticated;

-- Refresh PostgREST
NOTIFY pgrst, 'reload schema';

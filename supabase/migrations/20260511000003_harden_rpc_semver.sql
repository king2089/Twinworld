-- Migration: Harden RPC Semantic Versioning (v5)
-- Purpose: Ensures the get_ota_updates RPC uses proper semantic version comparison 
-- handles pre-release suffixes, has correct EXECUTE permissions, and 
-- treats "2.7" as equal to "2.7.0" via segment padding.

CREATE OR REPLACE FUNCTION public.get_ota_updates(current_version TEXT, target_platform TEXT)
RETURNS SETOF public.system_updates AS $$
BEGIN
    RETURN QUERY
    SELECT *
    FROM public.system_updates
    WHERE 
        -- Safety Flag: Only manifest published nodes
        (published = true)
        AND
        -- Platform check: Match 'all' or the specific target platform
        (platform = 'all' OR platform = target_platform)
        AND
        -- Rollout: Ensure 100% manifestation
        (rollout_percentage = 100)
        AND
        -- Proper SemVer comparison with 3-segment padding normalization:
        -- Case 1: Numerical part is strictly greater (normalized to 3 segments)
        ((
          (string_to_array(regexp_replace(version, '-.*$', ''), '.')::int[] || '{0,0,0}'::int[])[1:3] > 
          (string_to_array(regexp_replace(current_version, '-.*$', ''), '.')::int[] || '{0,0,0}'::int[])[1:3]
        )
        OR
        -- Case 2: Numerical parts are equal (normalized), but target is a stable release and current is a pre-release
        (
          (string_to_array(regexp_replace(version, '-.*$', ''), '.')::int[] || '{0,0,0}'::int[])[1:3] = 
          (string_to_array(regexp_replace(current_version, '-.*$', ''), '.')::int[] || '{0,0,0}'::int[])[1:3]
          AND version !~ '-' AND current_version ~ '-'
        ))
    ORDER BY 
        (string_to_array(regexp_replace(version, '-.*$', ''), '.')::int[] || '{0,0,0}'::int[])[1:3] DESC,
        created_at DESC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant permissions explicitly to ensure visibility in the schema cache
GRANT EXECUTE ON FUNCTION public.get_ota_updates(TEXT, TEXT) TO anon, authenticated;

-- Notify postgrest to reload the schema cache
NOTIFY pgrst, 'reload schema';

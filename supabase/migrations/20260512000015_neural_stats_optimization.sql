-- Neural Stats Optimization & Permission Restoration
-- Version: v2.9.3-SQL-FIX

-- 1. Create Neural Stats RPC for CommandCenter performance
CREATE OR REPLACE FUNCTION get_neural_stats(p_user_id uuid)
RETURNS json AS $$
DECLARE
    v_stats json;
BEGIN
    SELECT json_build_object(
        'follower_count', (SELECT count(*)::int FROM follows WHERE following_id = p_user_id),
        'artist_mode_active', p.artist_mode_active,
        'creator_mode_active', p.creator_mode_active,
        'blogger_mode_active', p.blogger_mode_active,
        'is_verified', p.artist_verified,
        'vibe_color', p.vibe_color,
        'avatar_url', p.avatar_url,
        'username', p.username,
        'full_name', p.full_name
    ) INTO v_stats
    FROM profiles p
    WHERE p.id = p_user_id;

    RETURN v_stats;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 2. Restore Discovery Permissions
GRANT EXECUTE ON FUNCTION get_discovery_feed(int, int) TO authenticated;
GRANT EXECUTE ON FUNCTION get_discovery_feed(int, int) TO anon;

GRANT EXECUTE ON FUNCTION get_rising_creators_by_category(text, int) TO authenticated;
GRANT EXECUTE ON FUNCTION get_rising_creators_by_category(text, int) TO anon;

GRANT EXECUTE ON FUNCTION get_neural_stats(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION get_neural_stats(uuid) TO anon;

-- 3. Audit Logging (Optional but recommended for Neural Signal)
INSERT INTO security_logs (event_type, details)
VALUES ('SYSTEM_OPTIMIZATION', 'Manifested get_neural_stats and restored discovery permissions for v2.9.3');

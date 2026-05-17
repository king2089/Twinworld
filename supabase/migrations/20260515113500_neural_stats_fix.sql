-- Neural Stats Optimization: Gamer Mode Sync
-- Restoring the gamer_mode_active node to the neural handshake.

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
        'gamer_mode_active', p.gamer_mode_active,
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

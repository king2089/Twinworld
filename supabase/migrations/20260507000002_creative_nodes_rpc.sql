-- RPC to get creative nodes status
CREATE OR REPLACE FUNCTION get_creative_nodes_status()
RETURNS json AS $$
DECLARE
    v_user_id uuid;
    v_follower_count bigint;
BEGIN
    v_user_id := auth.uid();
    
    -- Count followers
    SELECT count(*) INTO v_follower_count 
    FROM public.follows 
    WHERE following_id = v_user_id;
    
    RETURN json_build_array(
        json_build_object(
            'id', 'drafts',
            'title', 'Drafts',
            'icon', 'document-text-outline',
            'color', '#00CCFF',
            'unlocked', true,
            'threshold', 0,
            'remaining', 0,
            'count', (SELECT count(*) FROM public.videos WHERE user_id = v_user_id AND status = 'draft')
        ),
        json_build_object(
            'id', 'sounds',
            'title', 'Saved Sounds',
            'icon', 'musical-notes-outline',
            'color', '#FF3399',
            'unlocked', v_follower_count >= 5,
            'threshold', 5,
            'remaining', GREATEST(0, 5 - v_follower_count),
            'count', 12 -- Mock count for now
        ),
        json_build_object(
            'id', 'filters',
            'title', 'Neural Filters',
            'icon', 'color-filter-outline',
            'color', '#7B2FFF',
            'unlocked', v_follower_count >= 15,
            'threshold', 15,
            'remaining', GREATEST(0, 15 - v_follower_count),
            'count', 8 -- Mock count for now
        ),
        json_build_object(
            'id', 'vault',
            'title', 'Asset Vault',
            'icon', 'images-outline',
            'color', '#FFD700',
            'unlocked', v_follower_count >= 30,
            'threshold', 30,
            'remaining', GREATEST(0, 30 - v_follower_count),
            'count', 24 -- Mock count for now
        )
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

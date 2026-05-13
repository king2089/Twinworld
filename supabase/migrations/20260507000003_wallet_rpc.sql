-- RPC to get wallet unlock status
CREATE OR REPLACE FUNCTION get_wallet_unlock_status()
RETURNS json AS $$
DECLARE
    v_user_id uuid;
    v_follower_count bigint;
    v_threshold bigint := 50; -- Threshold for Wallet access
    v_unlocked boolean;
    v_remaining bigint;
BEGIN
    v_user_id := auth.uid();
    
    -- Count followers
    SELECT count(*) INTO v_follower_count 
    FROM public.follows 
    WHERE following_id = v_user_id;
    
    v_unlocked := v_follower_count >= v_threshold;
    v_remaining := GREATEST(0, v_threshold - v_follower_count);
    
    RETURN json_build_object(
        'unlocked', v_unlocked,
        'follower_count', v_follower_count,
        'remaining', v_remaining,
        'threshold', v_threshold
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

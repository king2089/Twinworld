-- Fix: permission denied for function create_collab_event_from_video
-- This function was created in the live database outside of migrations.
-- We re-define it here with SECURITY DEFINER to ensure it can always execute
-- without permission issues, and grant EXECUTE to all relevant roles.

CREATE OR REPLACE FUNCTION public.create_collab_event_from_video(
    p_video_id UUID,
    p_event_type TEXT
)
RETURNS VOID AS $$
DECLARE
    v_project_id UUID;
    v_collab_amount DECIMAL(10, 4);
BEGIN
    -- Check if the video is linked to a collab project
    SELECT collab_project_id INTO v_project_id
    FROM public.videos
    WHERE id = p_video_id;

    -- No-op if video is not part of any collab project
    IF v_project_id IS NULL THEN
        RETURN;
    END IF;

    -- Resolve the rate for this event type from the config table
    SELECT amount_per_unit INTO v_collab_amount
    FROM public.collab_rate_config
    WHERE event_type = p_event_type
      AND is_active = TRUE;

    -- Insert the engagement event; trigger will handle payout splits
    INSERT INTO public.collab_engagement_events (project_id, video_id, event_type, amount)
    VALUES (v_project_id, p_video_id, p_event_type, COALESCE(v_collab_amount, 0));

EXCEPTION
    WHEN OTHERS THEN
        -- Silently absorb errors so comment/like flows are never blocked
        RAISE WARNING '[ColabBridge] Neural engagement event failed for video %: %', p_video_id, SQLERRM;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Grant EXECUTE to all relevant roles
GRANT EXECUTE ON FUNCTION public.create_collab_event_from_video(UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_collab_event_from_video(UUID, TEXT) TO anon;
GRANT EXECUTE ON FUNCTION public.create_collab_event_from_video(UUID, TEXT) TO service_role;

-- Also ensure the sync_engagement_to_blogger_stats trigger function
-- has broad permissions since it fires on every comment, like, and bookmark.
GRANT EXECUTE ON FUNCTION public.sync_engagement_to_blogger_stats() TO authenticated;
GRANT EXECUTE ON FUNCTION public.sync_engagement_to_blogger_stats() TO anon;
GRANT EXECUTE ON FUNCTION public.sync_engagement_to_blogger_stats() TO service_role;

-- Ensure the collab engagement tables are accessible to the trigger's security context
GRANT INSERT ON TABLE public.collab_engagement_events TO authenticated;
GRANT INSERT ON TABLE public.collab_engagement_events TO service_role;
GRANT SELECT ON TABLE public.collab_rate_config TO authenticated;
GRANT SELECT ON TABLE public.collab_rate_config TO service_role;

NOTIFY pgrst, 'reload schema';

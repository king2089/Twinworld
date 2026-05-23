-- Crew logo URL (stored in avatars bucket under {user_id}/crew_logo_*)

ALTER TABLE public.map_crews
    ADD COLUMN IF NOT EXISTS logo_url text;

CREATE OR REPLACE FUNCTION public.create_map_crew(
    p_name text,
    p_territory_mode text,
    p_tag text DEFAULT NULL,
    p_crew_color text DEFAULT NULL,
    p_logo_url text DEFAULT NULL
)
RETURNS uuid AS $$
DECLARE
    v_uid uuid := auth.uid();
    v_crew_id uuid;
    v_color text;
    v_code text;
    v_logo text;
BEGIN
    IF v_uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;

    IF p_territory_mode = 'creator' AND NOT public.is_map_creator_eligible(v_uid) THEN
        RAISE EXCEPTION 'Creator mode required to charter a Creators crew';
    END IF;
    IF p_territory_mode = 'artist' AND NOT public.is_map_artist_eligible(v_uid) THEN
        RAISE EXCEPTION 'Artist mode required to charter an Artists crew';
    END IF;

    IF public.user_map_crew_for_mode(v_uid, p_territory_mode) IS NOT NULL THEN
        RAISE EXCEPTION 'You are already in a crew for this territory mode';
    END IF;

    v_color := public.map_territory_color_for_user(v_uid, p_crew_color);
    v_code := public.generate_map_crew_invite_code();
    v_logo := NULLIF(trim(p_logo_url), '');

    INSERT INTO public.map_crews (name, tag, leader_id, territory_mode, crew_color, invite_code, logo_url)
    VALUES (trim(p_name), NULLIF(trim(p_tag), ''), v_uid, p_territory_mode, v_color, v_code, v_logo)
    RETURNING id INTO v_crew_id;

    INSERT INTO public.map_crew_members (crew_id, user_id, role)
    VALUES (v_crew_id, v_uid, 'leader');

    RETURN v_crew_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.update_map_crew_logo(
    p_crew_id uuid,
    p_logo_url text
)
RETURNS uuid AS $$
DECLARE
    v_uid uuid := auth.uid();
    v_logo text;
BEGIN
    IF v_uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;

    IF NOT EXISTS (
        SELECT 1 FROM public.map_crews
        WHERE id = p_crew_id AND leader_id = v_uid AND is_active = true
    ) THEN
        RAISE EXCEPTION 'Only the crew leader can update the logo';
    END IF;

    v_logo := NULLIF(trim(p_logo_url), '');

    UPDATE public.map_crews
    SET logo_url = v_logo
    WHERE id = p_crew_id;

    RETURN p_crew_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION public.create_map_crew(text, text, text, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_map_crew_logo(uuid, text) TO authenticated;

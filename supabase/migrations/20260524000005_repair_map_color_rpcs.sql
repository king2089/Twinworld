-- Repair: ensure color RPCs exist and refresh PostgREST schema cache

CREATE OR REPLACE FUNCTION public.normalize_hex_color(p_color text)
RETURNS text AS $$
BEGIN
    IF p_color IS NULL OR trim(p_color) = '' THEN
        RETURN NULL;
    END IF;
    IF NOT (trim(p_color) ~ '^#[0-9A-Fa-f]{6}$') THEN
        RAISE EXCEPTION 'Invalid color — use #RRGGBB format';
    END IF;
    RETURN upper(trim(p_color));
END;
$$ LANGUAGE plpgsql IMMUTABLE;

CREATE OR REPLACE FUNCTION public.set_map_territory_color(p_color text)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_uid uuid := auth.uid();
    v_color text;
BEGIN
    IF v_uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;

    v_color := public.normalize_hex_color(p_color);
    IF v_color IS NULL THEN
        RAISE EXCEPTION 'Color is required';
    END IF;

    UPDATE public.profiles SET map_territory_color = v_color WHERE id = v_uid;

    UPDATE public.map_territory_blocks
    SET claim_color = v_color
    WHERE claimed_by = v_uid;

    RETURN v_color;
END;
$$;

CREATE OR REPLACE FUNCTION public.update_map_crew_color(p_crew_id uuid, p_color text)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_uid uuid := auth.uid();
    v_color text;
BEGIN
    IF v_uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;

    IF NOT EXISTS (
        SELECT 1 FROM public.map_crews
        WHERE id = p_crew_id AND leader_id = v_uid AND is_active = true
    ) THEN
        RAISE EXCEPTION 'Only the crew leader can change crew color';
    END IF;

    v_color := public.normalize_hex_color(p_color);
    IF v_color IS NULL THEN
        RAISE EXCEPTION 'Color is required';
    END IF;

    UPDATE public.map_crews SET crew_color = v_color WHERE id = p_crew_id;
    RETURN v_color;
END;
$$;

GRANT EXECUTE ON FUNCTION public.set_map_territory_color(text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.update_map_crew_color(uuid, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.normalize_hex_color(text) TO authenticated, service_role;

NOTIFY pgrst, 'reload schema';

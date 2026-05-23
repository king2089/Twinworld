-- Map Crews: squads, invite codes, territory block linking

CREATE TABLE IF NOT EXISTS public.map_crews (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    name text NOT NULL CHECK (char_length(trim(name)) BETWEEN 2 AND 32),
    tag text CHECK (tag IS NULL OR char_length(trim(tag)) BETWEEN 2 AND 6),
    leader_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    territory_mode text NOT NULL CHECK (territory_mode IN ('creator', 'artist')),
    crew_color text,
    invite_code text NOT NULL UNIQUE,
    max_members integer NOT NULL DEFAULT 8 CHECK (max_members BETWEEN 2 AND 16),
    revenue_split_note text DEFAULT 'Equal split among active members when territory revenue settles.',
    heat_score numeric(12,4) DEFAULT 0,
    is_active boolean DEFAULT true,
    created_at timestamptz DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE TABLE IF NOT EXISTS public.map_crew_members (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    crew_id uuid NOT NULL REFERENCES public.map_crews(id) ON DELETE CASCADE,
    user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    role text NOT NULL DEFAULT 'member' CHECK (role IN ('leader', 'member')),
    joined_at timestamptz DEFAULT timezone('utc'::text, now()) NOT NULL,
    UNIQUE (crew_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_map_crew_members_user ON public.map_crew_members(user_id);
CREATE INDEX IF NOT EXISTS idx_map_crews_mode_active ON public.map_crews(territory_mode, is_active);

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'map_territory_blocks_crew_id_fkey'
    ) THEN
        ALTER TABLE public.map_territory_blocks
            ADD CONSTRAINT map_territory_blocks_crew_id_fkey
            FOREIGN KEY (crew_id) REFERENCES public.map_crews(id) ON DELETE SET NULL;
    END IF;
END $$;

ALTER TABLE public.map_crews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.map_crew_members ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "map_crews_public_read" ON public.map_crews;
CREATE POLICY "map_crews_public_read" ON public.map_crews
    FOR SELECT USING (is_active = true);

DROP POLICY IF EXISTS "map_crew_members_public_read" ON public.map_crew_members;
CREATE POLICY "map_crew_members_public_read" ON public.map_crew_members
    FOR SELECT USING (true);

CREATE OR REPLACE FUNCTION public.generate_map_crew_invite_code()
RETURNS text AS $$
DECLARE
    v_code text;
    v_tries integer := 0;
BEGIN
    LOOP
        v_code := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));
        EXIT WHEN NOT EXISTS (SELECT 1 FROM public.map_crews WHERE invite_code = v_code);
        v_tries := v_tries + 1;
        IF v_tries > 20 THEN
            RAISE EXCEPTION 'Could not generate invite code';
        END IF;
    END LOOP;
    RETURN v_code;
END;
$$ LANGUAGE plpgsql VOLATILE;

CREATE OR REPLACE FUNCTION public.user_map_crew_for_mode(p_user_id uuid, p_mode text)
RETURNS uuid AS $$
    SELECT m.crew_id
    FROM public.map_crew_members m
    JOIN public.map_crews c ON c.id = m.crew_id
    WHERE m.user_id = p_user_id
      AND c.territory_mode = p_mode
      AND c.is_active = true
    LIMIT 1;
$$ LANGUAGE sql STABLE SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.refresh_map_crew_heat(p_crew_id uuid)
RETURNS void AS $$
BEGIN
    UPDATE public.map_crews c
    SET heat_score = COALESCE((
        SELECT SUM(COALESCE(b.heat_score, 0))
        FROM public.map_territory_blocks b
        WHERE b.crew_id = p_crew_id
    ), 0)
    WHERE c.id = p_crew_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.create_map_crew(
    p_name text,
    p_territory_mode text,
    p_tag text DEFAULT NULL,
    p_crew_color text DEFAULT NULL
)
RETURNS uuid AS $$
DECLARE
    v_uid uuid := auth.uid();
    v_crew_id uuid;
    v_color text;
    v_code text;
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

    INSERT INTO public.map_crews (name, tag, leader_id, territory_mode, crew_color, invite_code)
    VALUES (trim(p_name), NULLIF(trim(p_tag), ''), v_uid, p_territory_mode, v_color, v_code)
    RETURNING id INTO v_crew_id;

    INSERT INTO public.map_crew_members (crew_id, user_id, role)
    VALUES (v_crew_id, v_uid, 'leader');

    RETURN v_crew_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.join_map_crew(p_invite_code text)
RETURNS uuid AS $$
DECLARE
    v_uid uuid := auth.uid();
    v_crew public.map_crews%ROWTYPE;
    v_count integer;
BEGIN
    IF v_uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;

    SELECT * INTO v_crew FROM public.map_crews
    WHERE upper(trim(p_invite_code)) = invite_code AND is_active = true;

    IF NOT FOUND THEN RAISE EXCEPTION 'Invalid or expired crew invite code'; END IF;

    IF v_crew.territory_mode = 'creator' AND NOT public.is_map_creator_eligible(v_uid) THEN
        RAISE EXCEPTION 'Creator mode required for this crew';
    END IF;
    IF v_crew.territory_mode = 'artist' AND NOT public.is_map_artist_eligible(v_uid) THEN
        RAISE EXCEPTION 'Artist mode required for this crew';
    END IF;

    IF public.user_map_crew_for_mode(v_uid, v_crew.territory_mode) IS NOT NULL THEN
        RAISE EXCEPTION 'Leave your current crew before joining another';
    END IF;

    SELECT count(*) INTO v_count FROM public.map_crew_members WHERE crew_id = v_crew.id;
    IF v_count >= v_crew.max_members THEN
        RAISE EXCEPTION 'This crew is full';
    END IF;

    INSERT INTO public.map_crew_members (crew_id, user_id, role)
    VALUES (v_crew.id, v_uid, 'member');

    RETURN v_crew.id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.leave_map_crew()
RETURNS boolean AS $$
DECLARE
    v_uid uuid := auth.uid();
    v_crew_id uuid;
    v_role text;
    v_member_count integer;
BEGIN
    IF v_uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;

    SELECT m.crew_id, m.role INTO v_crew_id, v_role
    FROM public.map_crew_members m
    JOIN public.map_crews c ON c.id = m.crew_id
    WHERE m.user_id = v_uid AND c.is_active = true
    LIMIT 1;

    IF v_crew_id IS NULL THEN RAISE EXCEPTION 'You are not in an active crew'; END IF;

    IF v_role = 'leader' THEN
        SELECT count(*) INTO v_member_count FROM public.map_crew_members WHERE crew_id = v_crew_id;
        IF v_member_count > 1 THEN
            RAISE EXCEPTION 'Transfer leadership or dissolve the crew before leaving as leader';
        END IF;
        UPDATE public.map_territory_blocks SET crew_id = NULL WHERE crew_id = v_crew_id;
        DELETE FROM public.map_crew_members WHERE crew_id = v_crew_id;
        UPDATE public.map_crews SET is_active = false WHERE id = v_crew_id;
        RETURN true;
    END IF;

    DELETE FROM public.map_crew_members WHERE crew_id = v_crew_id AND user_id = v_uid;
    UPDATE public.map_territory_blocks SET crew_id = NULL
    WHERE crew_id = v_crew_id AND claimed_by = v_uid;

    PERFORM public.refresh_map_crew_heat(v_crew_id);
    RETURN true;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.dissolve_map_crew()
RETURNS boolean AS $$
DECLARE
    v_uid uuid := auth.uid();
    v_crew_id uuid;
BEGIN
    IF v_uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;

    SELECT c.id INTO v_crew_id FROM public.map_crews c
    WHERE c.leader_id = v_uid AND c.is_active = true
    LIMIT 1;

    IF v_crew_id IS NULL THEN RAISE EXCEPTION 'Only an active crew leader can dissolve'; END IF;

    UPDATE public.map_territory_blocks SET crew_id = NULL WHERE crew_id = v_crew_id;
    DELETE FROM public.map_crew_members WHERE crew_id = v_crew_id;
    UPDATE public.map_crews SET is_active = false WHERE id = v_crew_id;
    RETURN true;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.assign_territory_block_to_crew(p_block_id uuid)
RETURNS uuid AS $$
DECLARE
    v_uid uuid := auth.uid();
    v_block public.map_territory_blocks%ROWTYPE;
    v_crew_id uuid;
BEGIN
    IF v_uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;

    SELECT * INTO v_block FROM public.map_territory_blocks WHERE id = p_block_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Territory block not found'; END IF;

    IF v_block.claimed_by IS NULL OR v_block.claimed_by <> v_uid THEN
        RAISE EXCEPTION 'You must claim this block before linking it to your crew';
    END IF;

    v_crew_id := public.user_map_crew_for_mode(v_uid, v_block.territory_mode);
    IF v_crew_id IS NULL THEN
        RAISE EXCEPTION 'Join or create a crew for this territory mode first';
    END IF;

    UPDATE public.map_territory_blocks
    SET crew_id = v_crew_id
    WHERE id = p_block_id;

    PERFORM public.refresh_map_crew_heat(v_crew_id);
    RETURN p_block_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION public.create_map_crew(text, text, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.join_map_crew(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.leave_map_crew() TO authenticated;
GRANT EXECUTE ON FUNCTION public.dissolve_map_crew() TO authenticated;
GRANT EXECUTE ON FUNCTION public.assign_territory_block_to_crew(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.user_map_crew_for_mode(uuid, text) TO authenticated;

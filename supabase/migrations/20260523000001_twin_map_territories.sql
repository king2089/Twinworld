-- Twin Map: Creators Territory & Artists Territory (claimable blocks + crew placeholder)

CREATE TABLE IF NOT EXISTS public.map_territory_blocks (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    region_id uuid NOT NULL REFERENCES public.map_regions(id) ON DELETE CASCADE,
    territory_mode text NOT NULL CHECK (territory_mode IN ('creator', 'artist')),
    block_key text NOT NULL,
    grid_x integer NOT NULL,
    grid_y integer NOT NULL,
    center_lat double precision NOT NULL,
    center_lng double precision NOT NULL,
    half_lat double precision DEFAULT 1.15,
    half_lng double precision DEFAULT 1.15,
    claimed_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
    claim_color text,
    crew_id uuid,
    heat_score numeric(12,4) DEFAULT 0,
    claimed_at timestamptz,
    created_at timestamptz DEFAULT timezone('utc'::text, now()) NOT NULL,
    UNIQUE (region_id, territory_mode, grid_x, grid_y)
);

CREATE INDEX IF NOT EXISTS idx_map_territory_blocks_mode_claimed
    ON public.map_territory_blocks(territory_mode, claimed_by);
CREATE INDEX IF NOT EXISTS idx_map_territory_blocks_region_mode
    ON public.map_territory_blocks(region_id, territory_mode);

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'profiles' AND column_name = 'map_territory_color'
    ) THEN
        ALTER TABLE public.profiles ADD COLUMN map_territory_color text;
    END IF;
END $$;

ALTER TABLE public.map_territory_blocks ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "map_territory_blocks_public_read" ON public.map_territory_blocks;
CREATE POLICY "map_territory_blocks_public_read" ON public.map_territory_blocks
    FOR SELECT USING (true);

CREATE OR REPLACE FUNCTION public.map_territory_color_for_user(p_user_id uuid, p_override text DEFAULT NULL)
RETURNS text AS $$
DECLARE
    v_color text;
    v_hash text;
BEGIN
    IF p_override IS NOT NULL AND trim(p_override) ~ '^#[0-9A-Fa-f]{6}$' THEN
        RETURN upper(trim(p_override));
    END IF;

    SELECT map_territory_color INTO v_color FROM public.profiles WHERE id = p_user_id;
    IF v_color IS NOT NULL AND trim(v_color) ~ '^#[0-9A-Fa-f]{6}$' THEN
        RETURN upper(trim(v_color));
    END IF;

    v_hash := substr(md5(p_user_id::text), 1, 6);
    RETURN '#' || upper(v_hash);
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.claim_map_territory_block(
    p_block_id uuid,
    p_claim_color text DEFAULT NULL
)
RETURNS uuid AS $$
DECLARE
    v_uid uuid := auth.uid();
    v_block public.map_territory_blocks%ROWTYPE;
    v_color text;
BEGIN
    IF v_uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;

    SELECT * INTO v_block FROM public.map_territory_blocks WHERE id = p_block_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Territory block not found'; END IF;

    IF v_block.territory_mode = 'creator' AND NOT public.is_map_creator_eligible(v_uid) THEN
        RAISE EXCEPTION 'Creator mode required for Creators Territory';
    END IF;

    IF v_block.territory_mode = 'artist' AND NOT public.is_map_artist_eligible(v_uid) THEN
        RAISE EXCEPTION 'Artist mode required for Artists Territory';
    END IF;

    IF v_block.claimed_by IS NOT NULL AND v_block.claimed_by <> v_uid THEN
        RAISE EXCEPTION 'This block is already claimed';
    END IF;

    -- One block per mode: release prior holdings in same territory mode
    UPDATE public.map_territory_blocks
    SET claimed_by = NULL, claim_color = NULL, claimed_at = NULL, crew_id = NULL
    WHERE claimed_by = v_uid
      AND territory_mode = v_block.territory_mode
      AND id <> p_block_id;

    v_color := public.map_territory_color_for_user(v_uid, p_claim_color);

    UPDATE public.map_territory_blocks
    SET claimed_by = v_uid,
        claim_color = v_color,
        claimed_at = timezone('utc'::text, now())
    WHERE id = p_block_id;

    UPDATE public.profiles SET map_territory_color = v_color WHERE id = v_uid;

    RETURN p_block_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION public.claim_map_territory_block(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.map_territory_color_for_user(uuid, text) TO authenticated;

-- Seed 3×3 territory grids per region (creator + artist)
INSERT INTO public.map_territory_blocks (
    region_id, territory_mode, block_key, grid_x, grid_y, center_lat, center_lng
)
SELECT
    r.id,
    mode_val,
    r.slug || '-' || mode_val || '-' || gx || '-' || gy,
    gx,
    gy,
    r.center_lat + (gy - 1) * 3.5,
    r.center_lng + (gx - 1) * 3.5
FROM public.map_regions r
CROSS JOIN (VALUES ('creator'), ('artist')) AS modes(mode_val)
CROSS JOIN generate_series(0, 2) AS gx
CROSS JOIN generate_series(0, 2) AS gy
WHERE r.is_active = true
ON CONFLICT (region_id, territory_mode, grid_x, grid_y) DO NOTHING;

UPDATE public.system_config
SET twin_map_progress = GREATEST(COALESCE(twin_map_progress, 0), 85);

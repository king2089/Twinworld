-- Twin Map: regions, arenas, entries, prizes, artist broadcasts, RPCs

-- Regions (abstract geo zones on the live map)
CREATE TABLE IF NOT EXISTS public.map_regions (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    slug text UNIQUE NOT NULL,
    name text NOT NULL,
    center_lat double precision NOT NULL,
    center_lng double precision NOT NULL,
    map_zoom double precision DEFAULT 4.5,
    accent_color text DEFAULT '#00FF99',
    is_active boolean DEFAULT true,
    created_at timestamptz DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Arenas (creator video battles or artist broadcast wars per region)
CREATE TABLE IF NOT EXISTS public.map_arenas (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    region_id uuid NOT NULL REFERENCES public.map_regions(id) ON DELETE CASCADE,
    mode text NOT NULL CHECK (mode IN ('creator', 'artist')),
    title text NOT NULL,
    description text,
    prize_tc integer DEFAULT 0,
    prize_usd numeric(12,4) DEFAULT 0,
    entry_fee_tc integer DEFAULT 0,
    min_followers integer DEFAULT 0,
    status text NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'active', 'settled')),
    starts_at timestamptz NOT NULL,
    ends_at timestamptz NOT NULL,
    created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
    created_at timestamptz DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_map_arenas_region_status ON public.map_arenas(region_id, status);
CREATE INDEX IF NOT EXISTS idx_map_arenas_mode_status ON public.map_arenas(mode, status);

-- Competition entries
CREATE TABLE IF NOT EXISTS public.map_entries (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    arena_id uuid NOT NULL REFERENCES public.map_arenas(id) ON DELETE CASCADE,
    user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    entry_type text NOT NULL CHECK (entry_type IN ('creator_video', 'artist_live')),
    video_id uuid REFERENCES public.videos(id) ON DELETE SET NULL,
    live_session_id uuid REFERENCES public.live_sessions(id) ON DELETE SET NULL,
    score numeric(12,4) DEFAULT 0,
    rank integer,
    created_at timestamptz DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at timestamptz DEFAULT timezone('utc'::text, now()) NOT NULL,
    UNIQUE (arena_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_map_entries_arena_score ON public.map_entries(arena_id, score DESC);

-- Payout records
CREATE TABLE IF NOT EXISTS public.map_prizes (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    arena_id uuid NOT NULL REFERENCES public.map_arenas(id) ON DELETE CASCADE,
    winner_user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    amount_tc integer DEFAULT 0,
    amount_usd numeric(12,4) DEFAULT 0,
    prize_type text DEFAULT 'arena_winner',
    paid_at timestamptz,
    created_at timestamptz DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Artist live tiles on the map
CREATE TABLE IF NOT EXISTS public.map_artist_broadcasts (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    arena_id uuid REFERENCES public.map_arenas(id) ON DELETE SET NULL,
    region_id uuid REFERENCES public.map_regions(id) ON DELETE SET NULL,
    user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    live_session_id uuid REFERENCES public.live_sessions(id) ON DELETE SET NULL,
    lat double precision NOT NULL,
    lng double precision NOT NULL,
    listener_count integer DEFAULT 0,
    heat_score numeric(12,4) DEFAULT 0,
    is_active boolean DEFAULT true,
    started_at timestamptz DEFAULT timezone('utc'::text, now()) NOT NULL,
    ended_at timestamptz
);

CREATE INDEX IF NOT EXISTS idx_map_artist_broadcasts_active ON public.map_artist_broadcasts(is_active) WHERE is_active = true;

-- Live session map linkage
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'live_sessions' AND column_name = 'map_lat') THEN
        ALTER TABLE public.live_sessions ADD COLUMN map_lat double precision;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'live_sessions' AND column_name = 'map_lng') THEN
        ALTER TABLE public.live_sessions ADD COLUMN map_lng double precision;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'live_sessions' AND column_name = 'map_arena_id') THEN
        ALTER TABLE public.live_sessions ADD COLUMN map_arena_id uuid REFERENCES public.map_arenas(id) ON DELETE SET NULL;
    END IF;
END $$;

-- Monetization boost flag on profiles (creator arena winners)
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'profiles' AND column_name = 'map_monetization_boost_until') THEN
        ALTER TABLE public.profiles ADD COLUMN map_monetization_boost_until timestamptz;
    END IF;
END $$;

-- Progress telemetry for Command Center coming-soon meter
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'system_config' AND column_name = 'twin_map_progress') THEN
        ALTER TABLE public.system_config ADD COLUMN twin_map_progress integer DEFAULT 18;
    END IF;
END $$;

UPDATE public.system_config SET twin_map_progress = 58 WHERE twin_map_progress IS NULL OR twin_map_progress < 58;

-- RLS
ALTER TABLE public.map_regions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.map_arenas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.map_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.map_prizes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.map_artist_broadcasts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "map_regions_public_read" ON public.map_regions;
CREATE POLICY "map_regions_public_read" ON public.map_regions FOR SELECT USING (is_active = true);

DROP POLICY IF EXISTS "map_arenas_public_read" ON public.map_arenas;
CREATE POLICY "map_arenas_public_read" ON public.map_arenas FOR SELECT USING (true);

DROP POLICY IF EXISTS "map_entries_public_read" ON public.map_entries;
CREATE POLICY "map_entries_public_read" ON public.map_entries FOR SELECT USING (true);

DROP POLICY IF EXISTS "map_entries_own_write" ON public.map_entries;
CREATE POLICY "map_entries_own_write" ON public.map_entries FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "map_entries_own_update" ON public.map_entries FOR UPDATE USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "map_prizes_public_read" ON public.map_prizes;
CREATE POLICY "map_prizes_public_read" ON public.map_prizes FOR SELECT USING (true);

DROP POLICY IF EXISTS "map_artist_broadcasts_public_read" ON public.map_artist_broadcasts;
CREATE POLICY "map_artist_broadcasts_public_read" ON public.map_artist_broadcasts FOR SELECT USING (true);

DROP POLICY IF EXISTS "map_artist_broadcasts_own_write" ON public.map_artist_broadcasts;
CREATE POLICY "map_artist_broadcasts_own_write" ON public.map_artist_broadcasts FOR ALL USING (auth.uid() = user_id);

-- Owner UUID (Twin World master architect)
CREATE OR REPLACE FUNCTION public.is_twin_map_admin()
RETURNS boolean AS $$
BEGIN
    RETURN auth.uid() = '6c845bf5-cccf-4f3e-a155-8b8c60cab073'::uuid
        OR EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND lower(username) IN ('kendall', 'hoodtv'));
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.is_map_creator_eligible(p_user_id uuid)
RETURNS boolean AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM public.profiles
        WHERE id = p_user_id
          AND (is_creator = true OR creator_mode_active = true OR is_twin_map_admin())
    );
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.is_map_artist_eligible(p_user_id uuid)
RETURNS boolean AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM public.profiles
        WHERE id = p_user_id
          AND (is_artist = true OR artist_mode_active = true OR is_twin_map_admin())
    );
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.compute_map_video_score(p_video_id uuid)
RETURNS numeric AS $$
DECLARE
    v_views bigint;
    v_likes bigint;
BEGIN
    SELECT COALESCE(views, view_count, 0), COALESCE(like_count, 0)
    INTO v_views, v_likes
    FROM public.videos WHERE id = p_video_id;
    RETURN (COALESCE(v_views, 0) * 1.0) + (COALESCE(v_likes, 0) * 5.0);
END;
$$ LANGUAGE plpgsql STABLE;

CREATE OR REPLACE FUNCTION public.refresh_map_arena_scores(p_arena_id uuid)
RETURNS void AS $$
BEGIN
    UPDATE public.map_entries e
    SET score = public.compute_map_video_score(e.video_id),
        updated_at = NOW()
    WHERE e.arena_id = p_arena_id
      AND e.entry_type = 'creator_video'
      AND e.video_id IS NOT NULL;

    WITH ranked AS (
        SELECT id, ROW_NUMBER() OVER (ORDER BY score DESC, created_at ASC) AS rnk
        FROM public.map_entries
        WHERE arena_id = p_arena_id
    )
    UPDATE public.map_entries e
    SET rank = ranked.rnk
    FROM ranked
    WHERE e.id = ranked.id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.enter_map_creator_arena(p_arena_id uuid)
RETURNS uuid AS $$
DECLARE
    v_uid uuid := auth.uid();
    v_arena public.map_arenas%ROWTYPE;
    v_followers int;
    v_coins bigint;
    v_entry_id uuid;
BEGIN
    IF v_uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
    IF NOT public.is_map_creator_eligible(v_uid) THEN RAISE EXCEPTION 'Creator capability required'; END IF;

    SELECT * INTO v_arena FROM public.map_arenas WHERE id = p_arena_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'Arena not found'; END IF;
    IF v_arena.mode <> 'creator' THEN RAISE EXCEPTION 'Not a creator arena'; END IF;
    IF v_arena.status <> 'active' THEN RAISE EXCEPTION 'Arena is not active'; END IF;
    IF NOW() < v_arena.starts_at OR NOW() > v_arena.ends_at THEN RAISE EXCEPTION 'Arena outside active window'; END IF;

    SELECT COALESCE(follower_count, 0), COALESCE(coins, 0)
    INTO v_followers, v_coins FROM public.profiles WHERE id = v_uid;

    IF v_followers < v_arena.min_followers AND NOT public.is_twin_map_admin() THEN
        RAISE EXCEPTION 'Insufficient followers for this arena';
    END IF;

    IF v_arena.entry_fee_tc > 0 AND v_coins < v_arena.entry_fee_tc AND NOT public.is_twin_map_admin() THEN
        RAISE EXCEPTION 'Insufficient Twin Coins for entry fee';
    END IF;

    IF v_arena.entry_fee_tc > 0 AND NOT public.is_twin_map_admin() THEN
        UPDATE public.profiles SET coins = coins - v_arena.entry_fee_tc WHERE id = v_uid;
    END IF;

    INSERT INTO public.map_entries (arena_id, user_id, entry_type, score)
    VALUES (p_arena_id, v_uid, 'creator_video', 0)
    ON CONFLICT (arena_id, user_id) DO UPDATE SET updated_at = NOW()
    RETURNING id INTO v_entry_id;

    RETURN v_entry_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.submit_map_video_entry(p_entry_id uuid, p_video_id uuid)
RETURNS boolean AS $$
DECLARE
    v_uid uuid := auth.uid();
    v_entry public.map_entries%ROWTYPE;
BEGIN
    SELECT * INTO v_entry FROM public.map_entries WHERE id = p_entry_id AND user_id = v_uid;
    IF NOT FOUND THEN RAISE EXCEPTION 'Entry not found'; END IF;
    IF v_entry.entry_type <> 'creator_video' THEN RAISE EXCEPTION 'Invalid entry type'; END IF;

    IF NOT EXISTS (SELECT 1 FROM public.videos WHERE id = p_video_id AND user_id = v_uid AND is_published = true) THEN
        RAISE EXCEPTION 'Video not found or not owned';
    END IF;

    UPDATE public.map_entries
    SET video_id = p_video_id,
        score = public.compute_map_video_score(p_video_id),
        updated_at = NOW()
    WHERE id = p_entry_id;

    PERFORM public.refresh_map_arena_scores(v_entry.arena_id);
    RETURN true;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.claim_map_artist_broadcast(
    p_arena_id uuid,
    p_live_session_id uuid,
    p_lat double precision,
    p_lng double precision
)
RETURNS uuid AS $$
DECLARE
    v_uid uuid := auth.uid();
    v_broadcast_id uuid;
BEGIN
    IF v_uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
    IF NOT public.is_map_artist_eligible(v_uid) THEN RAISE EXCEPTION 'Artist capability required'; END IF;

    UPDATE public.map_artist_broadcasts SET is_active = false, ended_at = NOW()
    WHERE user_id = v_uid AND is_active = true;

    INSERT INTO public.map_artist_broadcasts (arena_id, region_id, user_id, live_session_id, lat, lng, is_active)
    SELECT p_arena_id, a.region_id, v_uid, p_live_session_id, p_lat, p_lng, true
    FROM public.map_arenas a WHERE a.id = p_arena_id
    RETURNING id INTO v_broadcast_id;

    UPDATE public.live_sessions
    SET map_lat = p_lat, map_lng = p_lng, map_arena_id = p_arena_id
    WHERE id = p_live_session_id AND user_id = v_uid;

    INSERT INTO public.map_entries (arena_id, user_id, entry_type, live_session_id, score)
    VALUES (p_arena_id, v_uid, 'artist_live', p_live_session_id, 0)
    ON CONFLICT (arena_id, user_id) DO UPDATE
    SET live_session_id = EXCLUDED.live_session_id, updated_at = NOW();

    RETURN v_broadcast_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.settle_map_arena(p_arena_id uuid)
RETURNS boolean AS $$
DECLARE
    v_arena public.map_arenas%ROWTYPE;
    v_winner public.map_entries%ROWTYPE;
BEGIN
    IF NOT public.is_twin_map_admin() THEN RAISE EXCEPTION 'Admin only'; END IF;

    SELECT * INTO v_arena FROM public.map_arenas WHERE id = p_arena_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Arena not found'; END IF;

    PERFORM public.refresh_map_arena_scores(p_arena_id);

    SELECT * INTO v_winner FROM public.map_entries
    WHERE arena_id = p_arena_id AND video_id IS NOT NULL
    ORDER BY score DESC, created_at ASC LIMIT 1;

    IF NOT FOUND THEN
        UPDATE public.map_arenas SET status = 'settled' WHERE id = p_arena_id;
        RETURN false;
    END IF;

    INSERT INTO public.map_prizes (arena_id, winner_user_id, amount_tc, amount_usd, paid_at)
    VALUES (p_arena_id, v_winner.user_id, v_arena.prize_tc, v_arena.prize_usd, NOW());

    IF v_arena.prize_tc > 0 THEN
        UPDATE public.profiles SET coins = COALESCE(coins, 0) + v_arena.prize_tc WHERE id = v_winner.user_id;
    END IF;

    IF v_arena.prize_usd > 0 THEN
        INSERT INTO public.blogger_stats (user_id, current_balance, updated_at)
        VALUES (v_winner.user_id, v_arena.prize_usd, NOW())
        ON CONFLICT (user_id) DO UPDATE
        SET current_balance = public.blogger_stats.current_balance + EXCLUDED.current_balance,
            updated_at = NOW();
    END IF;

    UPDATE public.profiles
    SET map_monetization_boost_until = NOW() + interval '14 days'
    WHERE id = v_winner.user_id;

    UPDATE public.map_arenas SET status = 'settled' WHERE id = p_arena_id;
    RETURN true;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION public.enter_map_creator_arena(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.submit_map_video_entry(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.claim_map_artist_broadcast(uuid, uuid, double precision, double precision) TO authenticated;
GRANT EXECUTE ON FUNCTION public.refresh_map_arena_scores(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.settle_map_arena(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_twin_map_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_map_creator_eligible(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_map_artist_eligible(uuid) TO authenticated;

-- Seed regions
INSERT INTO public.map_regions (slug, name, center_lat, center_lng, map_zoom, accent_color)
VALUES
    ('north-america', 'NORTH AMERICA', 45.0, -100.0, 3.2, '#00FF99'),
    ('europe', 'EUROPE', 50.0, 10.0, 3.8, '#00CCFF'),
    ('latam', 'LATAM', -15.0, -60.0, 3.0, '#FF3399'),
    ('apac', 'APAC', 15.0, 105.0, 3.0, '#7B2FFF')
ON CONFLICT (slug) DO NOTHING;

-- Seed active arenas (7-day window)
INSERT INTO public.map_arenas (region_id, mode, title, description, prize_tc, prize_usd, entry_fee_tc, min_followers, status, starts_at, ends_at)
SELECT r.id, 'creator', 'CREATOR VIDEO ARENA — WEEK 1',
    'Submit your best video. Top score wins TC, USD credit, and a 14-day monetization boost.',
    500, 25.00, 0, 0, 'active', NOW() - interval '1 day', NOW() + interval '6 days'
FROM public.map_regions r WHERE r.slug = 'north-america'
AND NOT EXISTS (SELECT 1 FROM public.map_arenas WHERE title LIKE 'CREATOR VIDEO ARENA%');

INSERT INTO public.map_arenas (region_id, mode, title, description, prize_tc, prize_usd, entry_fee_tc, min_followers, status, starts_at, ends_at)
SELECT r.id, 'artist', 'ARTIST BROADCAST WAR — LIVE',
    'Claim a tile and go live. Listener heat drives territory control on the map.',
    250, 0, 0, 0, 'active', NOW() - interval '1 day', NOW() + interval '6 days'
FROM public.map_regions r WHERE r.slug = 'north-america'
AND NOT EXISTS (SELECT 1 FROM public.map_arenas WHERE title LIKE 'ARTIST BROADCAST WAR%');

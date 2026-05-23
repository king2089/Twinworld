-- Additional Twin Map arenas across regions (idempotent)

INSERT INTO public.map_arenas (region_id, mode, title, description, prize_tc, prize_usd, entry_fee_tc, min_followers, status, starts_at, ends_at)
SELECT r.id, 'creator', 'CREATOR VIDEO ARENA — EU',
    'European creator video battle. Top engagement score wins TC and monetization boost.',
    300, 15.00, 0, 0, 'active', NOW() - interval '1 day', NOW() + interval '6 days'
FROM public.map_regions r WHERE r.slug = 'europe'
AND NOT EXISTS (SELECT 1 FROM public.map_arenas WHERE title = 'CREATOR VIDEO ARENA — EU');

INSERT INTO public.map_arenas (region_id, mode, title, description, prize_tc, prize_usd, entry_fee_tc, min_followers, status, starts_at, ends_at)
SELECT r.id, 'artist', 'ARTIST BROADCAST WAR — EU',
    'Claim a tile in Europe and go live. Listener heat drives map control.',
    150, 0, 0, 0, 'active', NOW() - interval '1 day', NOW() + interval '6 days'
FROM public.map_regions r WHERE r.slug = 'europe'
AND NOT EXISTS (SELECT 1 FROM public.map_arenas WHERE title = 'ARTIST BROADCAST WAR — EU');

INSERT INTO public.map_arenas (region_id, mode, title, description, prize_tc, prize_usd, entry_fee_tc, min_followers, status, starts_at, ends_at)
SELECT r.id, 'creator', 'CREATOR VIDEO ARENA — LATAM',
    'LATAM creator showdown — submit your best published video.',
    400, 20.00, 0, 0, 'active', NOW() - interval '1 day', NOW() + interval '6 days'
FROM public.map_regions r WHERE r.slug = 'latam'
AND NOT EXISTS (SELECT 1 FROM public.map_arenas WHERE title = 'CREATOR VIDEO ARENA — LATAM');

UPDATE public.system_config
SET twin_map_progress = GREATEST(COALESCE(twin_map_progress, 0), 72);

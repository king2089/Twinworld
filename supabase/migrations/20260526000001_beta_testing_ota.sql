-- Beta testing: profiles flags + staging OTA manifest for SoftwareUpdateScreen / Quantum Sync
-- Run: supabase db push   (or paste in Supabase SQL Editor)

-- ─── 1. Profile columns used by SoftwareUpdateScreen menu ───
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS sentient_ui_beta boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS auto_update_enabled boolean DEFAULT true;

COMMENT ON COLUMN public.profiles.sentient_ui_beta IS
  'BETA TESTING toggle in SoftwareUpdateScreen; also grants Live tab access (liveAccess.js)';
COMMENT ON COLUMN public.profiles.auto_update_enabled IS
  'AUTO UPDATE toggle in SoftwareUpdateScreen (default true)';

-- ─── 2. Enable ONE beta tester (replace UUID / username) ───
-- UPDATE public.profiles
-- SET
--   sentient_ui_beta = true,
--   auto_update_enabled = true,
--   software_version = '2.9.8'
-- WHERE id = 'YOUR-USER-UUID-HERE';

-- Or by username:
-- UPDATE public.profiles
-- SET sentient_ui_beta = true, auto_update_enabled = true
-- WHERE lower(username) = 'kendall';

-- ─── 3. Staging branch OTA (shown when app uses branch = staging in Update screen) ───
INSERT INTO public.system_updates (
  version,
  title,
  description,
  icon,
  is_new,
  release_notes,
  mandatory,
  published,
  platform,
  rollout_percentage,
  branch
)
VALUES (
  '2.9.9-beta',
  'COMMAND_CENTER_2_0_BETA',
  'Beta manifest: CC 2.0, Twin Map crews, economic recharge, FraudSentry ledger fix.',
  'flask-outline',
  true,
  '{
    "features": [
      {"title": "Command Center 2.0", "desc": "Grouped hub, pill tabs, sentient status bar.", "icon": "view-dashboard"},
      {"title": "Twin Map Crews", "desc": "Charter crews, logos, territory colors.", "icon": "map-marker-radius"},
      {"title": "Economic Stack", "desc": "Unified recharge, gifting, FraudSentry on real ledgers.", "icon": "wallet"},
      {"title": "Beta Testing Flag", "desc": "Enable sentient UI experiments from OTA menu.", "icon": "flask"}
    ]
  }'::jsonb,
  false,
  true,
  'all',
  100,
  'staging'
)
ON CONFLICT (version) DO UPDATE SET
  title = EXCLUDED.title,
  description = EXCLUDED.description,
  release_notes = EXCLUDED.release_notes,
  published = EXCLUDED.published,
  branch = EXCLUDED.branch,
  is_new = EXCLUDED.is_new;

-- Optional: development branch canary node
INSERT INTO public.system_updates (
  version, title, description, release_notes, mandatory, published, platform, rollout_percentage, branch
)
VALUES (
  '2.10.0-dev',
  'NEURAL_CANARY',
  'Internal development channel — not for production users.',
  '{"features": [{"title": "Canary", "desc": "Dev-only OTA probe.", "icon": "source-branch"}]}'::jsonb,
  false,
  true,
  'all',
  100,
  'development'
)
ON CONFLICT (version) DO UPDATE SET branch = EXCLUDED.branch, published = EXCLUDED.published;

-- ─── 4. Verify RPC (run manually after push) ───
-- SELECT * FROM public.get_ota_updates('2.9.8', 'ios', 'staging');
-- SELECT * FROM public.get_ota_updates('2.9.8', 'android', 'production');

NOTIFY pgrst, 'reload schema';

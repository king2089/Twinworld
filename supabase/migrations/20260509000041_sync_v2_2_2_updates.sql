-- Migration: Sync Twin World Game Engine v2.2.2 Logs
-- This migration adds the latest engine updates to the system_updates table.

-- Clear previous "is_new" flags for older versions
UPDATE public.system_updates 
SET is_new = false 
WHERE is_new = true;

-- Insert the v2.2.2 update logs
INSERT INTO public.system_updates (version, title, description, icon, is_new, created_at)
VALUES 
    ('2.2.2', 'Twin World Game Engine', 'Neural synthesis for Racing, Third-Person, and Top-Down games with shoot/reload controls.', 'controller-classic', true, now()),
    ('2.2.1', 'OTA Update Hub v2.2.2', 'Redesigned command center with pinkish-blue glassmorphism.', 'cloud-sync', true, now() - interval '1 minute')
ON CONFLICT DO NOTHING;

-- Notify postgrest to reload the schema cache
NOTIFY pgrst, 'reload schema';

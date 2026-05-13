-- Migration: Create system_updates table for dynamic changelogs
-- This allows Over-The-Air log updates without needing an app release.

CREATE TABLE IF NOT EXISTS public.system_updates (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    version text NOT NULL,
    title text NOT NULL,
    description text NOT NULL,
    icon text DEFAULT 'rocket-launch-outline',
    is_new boolean DEFAULT false,
    created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Enable RLS
ALTER TABLE public.system_updates ENABLE ROW LEVEL SECURITY;

-- Allow anyone to read the system updates
CREATE POLICY "System updates are viewable by everyone" 
ON public.system_updates FOR SELECT 
USING (true);

-- Allow admins/owners to insert/update updates (replace with your admin logic if needed)
-- For now, we'll restrict inserts to the owner, but since it's a migration, we insert directly below.

-- Insert the current logs so the app has data immediately
INSERT INTO public.system_updates (version, title, description, icon, is_new, created_at)
VALUES 
    ('1.5.0', 'Command Center v1.5.0', 'Over-The-Air (OTA) system updates, sleek 3-dots interface, and wider node radius.', 'cloud-sync', true, now()),
    ('1.4.0', 'UI Redesign Protocol', 'New profile grid, stories, lock, save, and likes interfaces.', 'brush', false, now() - interval '1 day'),
    ('1.3.0', 'Command Center v1.3.0', 'Optimizing and better performance for command center.', 'rocket-launch-outline', false, now() - interval '2 days'),
    ('1.2.5', 'Versioning Protocol', 'Centralized software synchronization logic.', 'identifier', false, now() - interval '2 days'),
    ('1.2.0', 'Biometric Face ID Node', 'Neural authentication enabled for iOS & Android.', 'face-recognition', false, now() - interval '3 days'),
    ('1.1.0', 'Haptic Engine v1.1.0', 'Enhanced neural resonance and adaptive feedback.', 'vibrate', false, now() - interval '4 days'),
    ('1.0.5', 'Off-Screen Notifications', 'Real-time synchronization even when the app is inactive.', 'bell-ring-outline', false, now() - interval '5 days'),
    ('1.0.1', 'Command Center', 'Dynamic node filtering and version locks.', 'view-dashboard-outline', false, now() - interval '6 days'),
    ('1.0.0', 'Neural Lab', 'Experimental biometric feedback optimizations.', 'flask-outline', false, now() - interval '7 days')
ON CONFLICT DO NOTHING;

-- Create an index to quickly sort by newest first
CREATE INDEX IF NOT EXISTS idx_system_updates_created_at ON public.system_updates(created_at DESC);

-- Notify postgrest to reload the schema cache
NOTIFY pgrst, 'reload schema';

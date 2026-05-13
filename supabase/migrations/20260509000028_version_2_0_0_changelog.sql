-- OTA Changelog Injection for 2.0.0
INSERT INTO public.system_updates (version, title, description, icon, is_new, created_at)
VALUES (
    '2.0.0', 
    'Twin Live Protocol', 
    'Major architecture upgrade: The Spatial Camera now features dual-mode switching with an independent Go Live broadcast dimension.', 
    'videocam-outline', 
    true, 
    now()
)
ON CONFLICT (version) DO UPDATE 
SET 
    title = EXCLUDED.title,
    description = EXCLUDED.description,
    is_new = EXCLUDED.is_new,
    created_at = EXCLUDED.created_at;

-- Notify postgrest
NOTIFY pgrst, 'reload schema';

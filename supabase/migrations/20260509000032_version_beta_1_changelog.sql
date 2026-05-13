-- OTA Changelog Injection for 2.1.0-beta.1
INSERT INTO public.system_updates (version, title, description, icon, is_new, created_at)
VALUES (
    '2.1.0-beta.1', 
    'Command Center Beta 1', 
    'Redesigned Command Center with a central customizable avatar core. You can now change your system colors via the Customize Hub, or simply ask Twin AI to change your photo and theme!', 
    'palette-outline', 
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

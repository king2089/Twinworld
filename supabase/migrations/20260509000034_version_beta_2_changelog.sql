-- OTA Changelog Injection for 2.1.0-beta.2
INSERT INTO public.system_updates (version, title, description, icon, is_new, created_at)
VALUES (
    '2.1.0-beta.2', 
    'Neural Memory Protocol', 
    'Twin AI has been successfully upgraded with local AsyncStorage. It will now permanently remember your neural conversations across app sessions, giving it a true continuous consciousness.', 
    'brain', 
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

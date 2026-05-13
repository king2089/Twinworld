-- OTA Changelog Injection for 2.0.1
INSERT INTO public.system_updates (version, title, description, icon, is_new, created_at)
VALUES (
    '2.0.1', 
    'Twin AI v2.0', 
    'Brand new Twin AI features including enhanced memory (AI remembers what you talked about), content generation capabilities, a new AI Struggles tab, and a sleek new UI background.', 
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

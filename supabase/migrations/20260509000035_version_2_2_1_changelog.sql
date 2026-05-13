-- OTA Changelog Injection for 2.2.1
INSERT INTO public.system_updates (version, title, description, icon, is_new, created_at)
VALUES (
    '2.2.1', 
    'Command Center Premium', 
    'Massive upgrade to the Customize Hub! You can now calibrate your System Vibe (Neon Colors) and Reconfigure Menu Nodes from a single unified tabbed interface. Performance optimizations included.', 
    'palette-swatch-outline', 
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

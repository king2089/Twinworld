-- OTA Changelog Injection for 2.2.2-beta.1
INSERT INTO public.system_updates (version, title, description, icon, is_new, created_at)
VALUES (
    '2.2.2-beta.1', 
    'Gamer Protocol & Monetization', 
    'The Gamer Dashboard is now live! Streamers can now track Neural Metrics (1.2M+ views), manage their 5% earnings share with Instant Payouts, receive virtual gifts like Neural Crowns, and join exclusive Prize Pool Tournaments.', 
    'controller-classic-outline', 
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

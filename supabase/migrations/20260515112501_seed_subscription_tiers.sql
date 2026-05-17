-- Seed Default Subscription Tiers for Alpha Testing
-- This ensures that the SubscriptionGate can manifest valid tiers for any creator.

-- Note: In production, creators would create their own tiers.
-- For the alpha manifest, we inject some global archetypes.

INSERT INTO public.creator_subscription_tiers (creator_id, name, description, price_coins)
SELECT id, 'Seed', 'Exclusive Badge and Early Access content.', 1000
FROM public.profiles
WHERE username IN ('king', 'TwinAI', 'twinworld')
ON CONFLICT DO NOTHING;

INSERT INTO public.creator_subscription_tiers (creator_id, name, description, price_coins)
SELECT id, 'Bloom', 'Priority Chat, Direct Manifestation, and Seed perks.', 5000
FROM public.profiles
WHERE username IN ('king', 'TwinAI', 'twinworld')
ON CONFLICT DO NOTHING;

INSERT INTO public.creator_subscription_tiers (creator_id, name, description, price_coins)
SELECT id, 'Galaxy', 'Custom AI Filters, Neural Mentorship, and all perks.', 25000
FROM public.profiles
WHERE username IN ('king', 'TwinAI', 'twinworld')
ON CONFLICT DO NOTHING;

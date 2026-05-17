-- ─── AI CASTS VIRAL MANIFESTATION [v2.9.5] ───
-- Adding viral frequency tracking to the AI Casts engine.

ALTER TABLE public.ai_casts 
ADD COLUMN is_viral BOOLEAN DEFAULT FALSE;

-- Force schema cache reload
NOTIFY pgrst, 'reload schema';

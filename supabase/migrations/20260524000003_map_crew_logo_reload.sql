-- Ensure logo_url exists and refresh PostgREST schema cache

ALTER TABLE public.map_crews
    ADD COLUMN IF NOT EXISTS logo_url text;

NOTIFY pgrst, 'reload schema';

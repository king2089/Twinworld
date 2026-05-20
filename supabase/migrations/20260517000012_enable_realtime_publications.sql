-- Migration 20260517000012_enable_realtime_publications.sql
-- Enable Postgres Realtime replication for live streams table using PL/pgSQL block

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.live_streams;
EXCEPTION
  WHEN OTHERS THEN
    -- Ignore error if table is already added to the publication
    NULL;
END $$;

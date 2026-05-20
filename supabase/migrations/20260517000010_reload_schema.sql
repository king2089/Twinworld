-- Migration 20260517000010_reload_schema.sql
-- Reload schema cache to apply live_participants schema immediately

NOTIFY pgrst, 'reload schema';

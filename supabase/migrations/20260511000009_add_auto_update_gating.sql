-- Migration: Add Auto-Update Gating to Profiles
-- Purpose: Allowing users to toggle between autonomous neural synchronization and manual manifest verification.

ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS auto_update_enabled BOOLEAN DEFAULT true;

-- Ensure the auth schema is aware of the new column for RLS and RPCs
NOTIFY pgrst, 'reload schema';

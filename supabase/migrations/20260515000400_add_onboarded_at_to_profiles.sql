-- Manifesting the 'onboarded_at' column for precise identity synchronization tracking.
-- Finalizes the v2.9.5 onboarding registry handshake.

ALTER TABLE profiles ADD COLUMN IF NOT EXISTS onboarded_at TIMESTAMPTZ;

-- Refresh the schema cache to ensure the PGRST204 error is purged.
NOTIFY pgrst, 'reload schema';

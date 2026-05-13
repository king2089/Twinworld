-- Neural Versioning Protocol Sync
ALTER TABLE profiles 
ADD COLUMN IF NOT EXISTS software_version INTEGER DEFAULT 1;

-- Add a comment for documentation
COMMENT ON COLUMN profiles.software_version IS 'The current menu/software version iteration authorized for this user node.';

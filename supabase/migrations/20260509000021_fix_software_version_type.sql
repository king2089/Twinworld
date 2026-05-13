-- Refining Neural Versioning Type
ALTER TABLE profiles 
ALTER COLUMN software_version TYPE NUMERIC;

-- Add a comment for clarification
COMMENT ON COLUMN profiles.software_version IS 'The current menu/software version iteration (Decimal support added for minor updates).';

-- Ensure software_version is TEXT to support semantic versioning (e.g., '2.6.3')
ALTER TABLE public.profiles 
ALTER COLUMN software_version TYPE TEXT USING software_version::text;

-- Update the column comment for clarity
COMMENT ON COLUMN public.profiles.software_version IS 'Stores the semantic version of the client software (e.g., 2.6.3)';

-- Neural Notification Synchronization
ALTER TABLE profiles 
ADD COLUMN IF NOT EXISTS push_token TEXT;

-- Add a comment
COMMENT ON COLUMN profiles.push_token IS 'The Expo Push Token for off-screen neural notifications.';

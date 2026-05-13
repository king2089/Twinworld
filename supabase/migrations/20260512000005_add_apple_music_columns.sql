-- Twin World Neural Sync: Apple Music Integration
-- Manifesting columns for Apple Music connectivity and state.

ALTER TABLE profiles 
ADD COLUMN IF NOT EXISTS apple_music_connected BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS apple_music_user_token TEXT,
ADD COLUMN IF NOT EXISTS apple_music_storefront TEXT DEFAULT 'us';

-- Documentation for Registry
COMMENT ON COLUMN profiles.apple_music_connected IS 'Identifies if the user node has established a high-fidelity handshake with Apple Music.';
COMMENT ON COLUMN profiles.apple_music_user_token IS 'The encrypted Music-User-Token for personal library access.';
COMMENT ON COLUMN profiles.apple_music_storefront IS 'The geographic storefront authorized for this user node.';

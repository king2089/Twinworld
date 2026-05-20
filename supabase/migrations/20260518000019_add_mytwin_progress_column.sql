-- Add mytwin_progress column to system_config table for real-time calibration progress
ALTER TABLE system_config ADD COLUMN IF NOT EXISTS mytwin_progress INTEGER DEFAULT 65;

-- Initialize the value
UPDATE system_config SET mytwin_progress = 65 WHERE id = 1;

-- Finalize Academy Module 4: Money Side
UPDATE academy_modules 
SET 
  title = 'Neural Economics: The 20x Payout Protocol', 
  description = 'Master the art of high-fidelity monetization. Learn to synchronize your brand with the 20x multiplier and master the Neural Handshake tipping protocol.', 
  icon = 'cash-outline', 
  color = '#FFCC00' 
WHERE slug = 'money-side-monetization';

-- Add a placeholder for the high-fidelity video tutorial link if needed
-- This will be replaced by the actual HeyGen embed later
UPDATE academy_modules
SET video_url = 'https://app.heygen.com/embeds/f3626cf10a0a4e3f91e8cd633a26f296'
WHERE slug = 'money-side-monetization';

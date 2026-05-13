-- Add DM Permissions to profiles
ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS dm_permissions text DEFAULT 'everyone' CHECK (dm_permissions IN ('everyone', 'followers', 'mutuals'));

-- Supabase migration to drop the deprecated legacy twin_tv_media_links table
DROP TABLE IF EXISTS public.twin_tv_media_links CASCADE;

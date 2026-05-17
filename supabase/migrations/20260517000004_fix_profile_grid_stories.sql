-- Drop the view first to prevent PostgreSQL column mismatch errors when table schema has evolved
DROP VIEW IF EXISTS public.profile_grid_videos;

-- Redefine profile_grid_videos to filter out stories so they do not post to the feed or profile grid.
CREATE VIEW public.profile_grid_videos AS
SELECT *
FROM public.videos
WHERE is_story = false OR is_story IS NULL;

-- Grant permissions to authenticated and anonymous users
GRANT SELECT ON public.profile_grid_videos TO authenticated;
GRANT SELECT ON public.profile_grid_videos TO anon;

-- Notify PostgREST to reload the schema cache so the changes take effect immediately
NOTIFY pgrst, 'reload schema';

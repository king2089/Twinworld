-- Ensure videos (stories) are viewable by everyone
DROP POLICY IF EXISTS "Videos are viewable by everyone" ON public.videos;
CREATE POLICY "Videos are viewable by everyone" 
ON public.videos FOR SELECT 
USING (true);

-- Ensure profiles are viewable by everyone
DROP POLICY IF EXISTS "Profiles are viewable by everyone" ON public.profiles;
CREATE POLICY "Profiles are viewable by everyone" 
ON public.profiles FOR SELECT 
USING (true);

-- Ensure story_views can be inserted by any authenticated user
DROP POLICY IF EXISTS "Users can insert their own story views" ON public.story_views;
CREATE POLICY "Users can insert their own story views" 
ON public.story_views FOR INSERT 
WITH CHECK (auth.uid() = viewer_id);

-- Ensure follows are viewable by everyone (needed for Following Story Bar)
DROP POLICY IF EXISTS "Follows are viewable by everyone" ON public.follows;
CREATE POLICY "Follows are viewable by everyone" 
ON public.follows FOR SELECT 
USING (true);

-- FORCE CACHE REFRESH
NOTIFY pgrst, 'reload schema';

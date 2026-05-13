-- Fix RLS for follows to support UPSERT (INSERT/UPDATE)
-- This ensures that followUser RPC or store logic can correctly synchronize follows

-- Drop existing policies to avoid conflicts
DROP POLICY IF EXISTS "Users can insert their own follows" ON public.follows;
DROP POLICY IF EXISTS "Users can view follows" ON public.follows;
DROP POLICY IF EXISTS "Users can delete their own follows" ON public.follows;
DROP POLICY IF EXISTS "Follows are viewable by everyone" ON public.follows;

-- 1. Anyone can see follows (public dimension)
CREATE POLICY "Follows are viewable by everyone" 
ON public.follows FOR SELECT 
USING (true);

-- 2. Users can only insert/upsert follows where they are the follower
CREATE POLICY "Users can insert their own follows" 
ON public.follows FOR INSERT 
WITH CHECK (auth.uid() = follower_id);

-- 3. Users can only update follows where they are the follower
-- Required for UPSERT pattern
CREATE POLICY "Users can update their own follows" 
ON public.follows FOR UPDATE 
USING (auth.uid() = follower_id);

-- 4. Users can only unfollow (delete) themselves
CREATE POLICY "Users can delete their own follows" 
ON public.follows FOR DELETE 
USING (auth.uid() = follower_id);

-- Force cache refresh
NOTIFY pgrst, 'reload schema';

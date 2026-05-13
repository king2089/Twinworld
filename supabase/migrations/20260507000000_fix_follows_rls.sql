-- Fix RLS for follows table
ALTER TABLE IF EXISTS public.follows ENABLE ROW LEVEL SECURITY;

-- Allow authenticated users to follow others
CREATE POLICY "Users can insert their own follows" 
ON public.follows 
FOR INSERT 
WITH CHECK (auth.uid() = follower_id);

-- Allow users to see who they follow and who follows them
CREATE POLICY "Users can view follows" 
ON public.follows 
FOR SELECT 
USING (auth.uid() = follower_id OR auth.uid() = following_id);

-- Allow users to unfollow
CREATE POLICY "Users can delete their own follows" 
ON public.follows 
FOR DELETE 
USING (auth.uid() = follower_id);

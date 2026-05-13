-- Story Views Tracking
CREATE TABLE IF NOT EXISTS public.story_views (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    story_id uuid REFERENCES public.videos(id) ON DELETE CASCADE,
    viewer_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
    created_at timestamp with time zone DEFAULT now(),
    UNIQUE(story_id, viewer_id)
);

-- RLS for Story Views
ALTER TABLE public.story_views ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own story views" 
ON public.story_views FOR SELECT 
USING (auth.uid() = viewer_id OR auth.uid() IN (SELECT user_id FROM public.videos WHERE id = story_id));

CREATE POLICY "Users can insert their own story views" 
ON public.story_views FOR INSERT 
WITH CHECK (auth.uid() = viewer_id);

-- Function to mark story as seen
CREATE OR REPLACE FUNCTION public.mark_story_as_seen(p_story_id uuid, p_viewer_id uuid)
RETURNS void AS $$
BEGIN
    INSERT INTO public.story_views (story_id, viewer_id)
    VALUES (p_story_id, p_viewer_id)
    ON CONFLICT (story_id, viewer_id) DO NOTHING;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to get story viewers
CREATE OR REPLACE FUNCTION public.get_story_viewers(p_story_id uuid)
RETURNS TABLE (
    viewer_id uuid,
    username text,
    avatar_url text,
    viewed_at timestamp with time zone
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        sv.viewer_id,
        p.username,
        p.avatar_url,
        sv.created_at as viewed_at
    FROM public.story_views sv
    JOIN public.profiles p ON sv.viewer_id = p.id
    WHERE sv.story_id = p_story_id
    ORDER BY sv.created_at DESC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

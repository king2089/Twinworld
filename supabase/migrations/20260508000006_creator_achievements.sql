-- Create Creator Academy Progress tracking
CREATE TABLE IF NOT EXISTS public.user_academy_progress (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
    module_id text NOT NULL,
    status text DEFAULT 'in_progress' CHECK (status IN ('in_progress', 'completed')),
    completed_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
    UNIQUE(user_id, module_id)
);

-- Create Creator Achievements (Badges)
CREATE TABLE IF NOT EXISTS public.creator_achievements (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
    type text NOT NULL, -- 'academy_graduate', 'engagement_pro', 'top_earner'
    metadata jsonb DEFAULT '{}'::jsonb,
    unlocked_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
    UNIQUE(user_id, type)
);

-- RLS
ALTER TABLE public.user_academy_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.creator_achievements ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own progress" ON public.user_academy_progress FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can update their own progress" ON public.user_academy_progress FOR ALL USING (auth.uid() = user_id);

CREATE POLICY "Users can view their own achievements" ON public.creator_achievements FOR SELECT USING (auth.uid() = user_id);

-- Force refresh
NOTIFY pgrst, 'reload schema';

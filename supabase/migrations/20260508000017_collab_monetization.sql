-- 1. Collaboration Projects
CREATE TABLE IF NOT EXISTS public.collab_projects (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    name text NOT NULL,
    description text,
    status text DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'in_progress', 'published', 'rejected')),
    creator_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
    created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 2. Collaboration Participants
CREATE TABLE IF NOT EXISTS public.collab_participants (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    project_id uuid REFERENCES public.collab_projects(id) ON DELETE CASCADE,
    user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
    role text NOT NULL CHECK (role IN ('blogger', 'artist', 'creator')),
    revenue_share_pct decimal(5,2) NOT NULL DEFAULT 33.33,
    created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
    UNIQUE(project_id, user_id)
);

-- 3. Collaboration Engagement Events
CREATE TABLE IF NOT EXISTS public.collab_engagement_events (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    project_id uuid REFERENCES public.collab_projects(id) ON DELETE CASCADE,
    video_id uuid, -- Link to feed_videos
    event_type text NOT NULL CHECK (event_type IN ('view', 'like', 'comment', 'boost')),
    amount decimal(10,4) NOT NULL DEFAULT 0.0000,
    created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 4. Collaboration Payout Splits
CREATE TABLE IF NOT EXISTS public.collab_payout_splits (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    event_id uuid REFERENCES public.collab_engagement_events(id) ON DELETE CASCADE,
    user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
    amount_split decimal(10,4) NOT NULL,
    created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 5. Collaboration Rate Configuration
DROP TABLE IF EXISTS public.collab_rate_config CASCADE;
CREATE TABLE public.collab_rate_config (
    event_type text PRIMARY KEY,
    amount_per_unit decimal(10,4) NOT NULL,
    is_active boolean DEFAULT true,
    updated_at timestamp with time zone DEFAULT now()
);

-- Seed Rate Configuration
INSERT INTO public.collab_rate_config (event_type, amount_per_unit) VALUES
('view', 0.0100),
('like', 0.0500),
('comment', 0.1000),
('boost', 1.0000)
ON CONFLICT (event_type) DO UPDATE SET amount_per_unit = EXCLUDED.amount_per_unit;

-- Trigger to auto-split payouts
CREATE OR REPLACE FUNCTION process_collab_payout_split()
RETURNS TRIGGER AS $$
DECLARE
    participant RECORD;
BEGIN
    -- For each participant in the project, create a payout split
    FOR participant IN 
        SELECT user_id, revenue_share_pct 
        FROM public.collab_participants 
        WHERE project_id = NEW.project_id
    LOOP
        INSERT INTO public.collab_payout_splits (event_id, user_id, amount_split)
        VALUES (NEW.id, participant.user_id, (NEW.amount * participant.revenue_share_pct / 100));
        
        INSERT INTO public.wallet_transactions (user_id, amount, type, metadata)
        VALUES (participant.user_id, (NEW.amount * participant.revenue_share_pct / 100), 'payout', 
                jsonb_build_object('collab_event_id', NEW.id, 'event_type', NEW.event_type));
    END LOOP;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Drop existing trigger if it exists
DROP TRIGGER IF EXISTS on_collab_engagement_event ON public.collab_engagement_events;

CREATE TRIGGER on_collab_engagement_event
AFTER INSERT ON public.collab_engagement_events
FOR EACH ROW EXECUTE FUNCTION process_collab_payout_split();

-- RLS
ALTER TABLE public.collab_projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.collab_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.collab_engagement_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.collab_payout_splits ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Participants can view their projects" ON public.collab_projects FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.collab_participants WHERE project_id = id AND user_id = auth.uid())
);

-- Notify PostgREST
NOTIFY pgrst, 'reload schema';

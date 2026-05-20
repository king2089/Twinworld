-- Migration 20260517000011_force_recreate_live_participants.sql
-- Force drop and recreate live_participants to apply user schema columns

DROP TABLE IF EXISTS public.live_participants CASCADE;

CREATE TABLE public.live_participants (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    stream_id UUID REFERENCES public.live_streams(id) ON DELETE CASCADE,
    user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
    role TEXT CHECK (role IN ('host', 'viewer')) NOT NULL,
    joined_at TIMESTAMPTZ DEFAULT now(),
    UNIQUE (stream_id, user_id)
);

-- Enable RLS for Live Participants
ALTER TABLE public.live_participants ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can view live participants" ON public.live_participants;
CREATE POLICY "Anyone can view live participants" 
ON public.live_participants FOR SELECT 
USING (true);

DROP POLICY IF EXISTS "Users can manage their own presence" ON public.live_participants;
CREATE POLICY "Users can manage their own presence" 
ON public.live_participants FOR ALL 
USING (auth.uid() = user_id);

-- Reload schema cache to apply changes immediately
NOTIFY pgrst, 'reload schema';

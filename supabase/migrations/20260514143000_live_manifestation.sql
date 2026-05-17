-- Live Manifestation Infrastructure
-- Enabling real-time broadcasting registry and telemetry.

CREATE TABLE IF NOT EXISTS public.live_streams (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
    channel_name TEXT NOT NULL,
    status TEXT DEFAULT 'active', -- active, ended, suspended
    started_at TIMESTAMPTZ DEFAULT now(),
    ended_at TIMESTAMPTZ,
    viewer_count INTEGER DEFAULT 0,
    metadata JSONB DEFAULT '{}'::jsonb
);

-- Enable RLS for Live Streams
ALTER TABLE public.live_streams ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Live streams are viewable by everyone" ON public.live_streams;
CREATE POLICY "Live streams are viewable by everyone" 
ON public.live_streams FOR SELECT 
USING (true);

DROP POLICY IF EXISTS "Creators can manage their own streams" ON public.live_streams;
CREATE POLICY "Creators can manage their own streams" 
ON public.live_streams FOR ALL 
USING (auth.uid() = user_id);

-- RPC: get_live_viewer_count
-- Fetches the current attendee pulse for a specific stream.
CREATE OR REPLACE FUNCTION public.get_live_viewer_count(stream_id UUID)
RETURNS INTEGER AS $$
BEGIN
    RETURN (SELECT viewer_count FROM public.live_streams WHERE id = stream_id);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- RPC: increment_live_viewers
CREATE OR REPLACE FUNCTION public.increment_live_viewers(stream_id UUID)
RETURNS VOID AS $$
BEGIN
    UPDATE public.live_streams 
    SET viewer_count = viewer_count + 1 
    WHERE id = stream_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- RPC: decrement_live_viewers
CREATE OR REPLACE FUNCTION public.decrement_live_viewers(stream_id UUID)
RETURNS VOID AS $$
BEGIN
    UPDATE public.live_streams 
    SET viewer_count = GREATEST(0, viewer_count - 1) 
    WHERE id = stream_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

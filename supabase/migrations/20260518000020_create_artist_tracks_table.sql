-- Create public.artist_tracks table
CREATE TABLE IF NOT EXISTS public.artist_tracks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    artist_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    genre VARCHAR(100) NOT NULL,
    tempo_bpm INTEGER,
    audio_url TEXT NOT NULL,
    cover_url TEXT,
    duration_seconds INTEGER NOT NULL,
    license_type VARCHAR(50) DEFAULT 'CREATIVE_COMMONS',
    status VARCHAR(50) DEFAULT 'PENDING_REVIEW', -- PENDING_REVIEW, APPROVED, REJECTED
    total_streams BIGINT DEFAULT 0,
    total_earnings_tc NUMERIC(20, 2) DEFAULT 0.00,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Indexes for lightning-fast querying in the Music Picker
CREATE INDEX IF NOT EXISTS idx_tracks_status_genre ON public.artist_tracks(status, genre);
CREATE INDEX IF NOT EXISTS idx_tracks_artist ON public.artist_tracks(artist_id);

-- Create public.track_stream_logs table
CREATE TABLE IF NOT EXISTS public.track_stream_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    track_id UUID REFERENCES public.artist_tracks(id) ON DELETE CASCADE,
    listener_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    video_id UUID, -- Video where the track was played (optional)
    duration_played INTEGER NOT NULL, -- in seconds
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Enable RLS
ALTER TABLE public.artist_tracks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.track_stream_logs ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if any
DROP POLICY IF EXISTS "Anyone can select approved tracks" ON public.artist_tracks;
DROP POLICY IF EXISTS "Artists can insert own tracks" ON public.artist_tracks;
DROP POLICY IF EXISTS "Artists can update own tracks" ON public.artist_tracks;
DROP POLICY IF EXISTS "Anyone can insert stream logs" ON public.track_stream_logs;
DROP POLICY IF EXISTS "Admins or listeners can view stream logs" ON public.track_stream_logs;

-- Policies for artist_tracks
CREATE POLICY "Anyone can select approved tracks" ON public.artist_tracks
    FOR SELECT USING (status = 'APPROVED');

CREATE POLICY "Artists can insert own tracks" ON public.artist_tracks
    FOR INSERT WITH CHECK (auth.uid() = artist_id);

CREATE POLICY "Artists can update own tracks" ON public.artist_tracks
    FOR UPDATE USING (auth.uid() = artist_id);

-- Policies for track_stream_logs
CREATE POLICY "Anyone can insert stream logs" ON public.track_stream_logs
    FOR INSERT WITH CHECK (true);

CREATE POLICY "Admins or listeners can view stream logs" ON public.track_stream_logs
    FOR SELECT USING (auth.uid() = listener_id OR auth.uid() IN (
        SELECT artist_id FROM public.artist_tracks WHERE id = track_id
    ));

-- Create trigger function to increment stream counts automatically
CREATE OR REPLACE FUNCTION public.increment_track_stream_counter()
RETURNS TRIGGER AS $$
BEGIN
    UPDATE public.artist_tracks
    SET total_streams = total_streams + 1
    WHERE id = NEW.track_id;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create trigger
DROP TRIGGER IF EXISTS trg_increment_track_stream ON public.track_stream_logs;
CREATE TRIGGER trg_increment_track_stream
    AFTER INSERT ON public.track_stream_logs
    FOR EACH ROW
    EXECUTE FUNCTION public.increment_track_stream_counter();

-- Grant permissions
GRANT ALL ON TABLE public.artist_tracks TO anon, authenticated, service_role;
GRANT ALL ON TABLE public.track_stream_logs TO anon, authenticated, service_role;

-- Update public.increment_track_stream_counter to support Phase 5: 0.05 TC real-time stream payout engine
CREATE OR REPLACE FUNCTION public.increment_track_stream_counter()
RETURNS TRIGGER AS $$
BEGIN
    UPDATE public.artist_tracks
    SET total_streams = total_streams + 1,
        total_earnings_tc = total_earnings_tc + 0.05
    WHERE id = NEW.track_id;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

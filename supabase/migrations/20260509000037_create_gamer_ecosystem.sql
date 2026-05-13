-- Create Gamer Ecosystem Tables
CREATE TABLE IF NOT EXISTS public.gamer_stats (
    user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    total_views BIGINT DEFAULT 0,
    total_likes BIGINT DEFAULT 0,
    total_comments BIGINT DEFAULT 0,
    current_balance DECIMAL(12,2) DEFAULT 0.00,
    follower_velocity DECIMAL(5,2) DEFAULT 0.00,
    followers_this_hour INTEGER DEFAULT 0,
    last_payout_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.gamer_tournaments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    title TEXT NOT NULL,
    prize_pool TEXT NOT NULL,
    start_time TIMESTAMP WITH TIME ZONE NOT NULL,
    entry_fee DECIMAL(10,2) DEFAULT 0.00,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE public.gamer_stats ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gamer_tournaments ENABLE ROW LEVEL SECURITY;

-- Policies for gamer_stats
CREATE POLICY "Users can view their own gamer stats" 
ON public.gamer_stats FOR SELECT 
USING (auth.uid() = user_id);

CREATE POLICY "Users can update their own gamer stats" 
ON public.gamer_stats FOR UPDATE 
USING (auth.uid() = user_id);

-- Policies for gamer_tournaments
CREATE POLICY "Everyone can view active tournaments" 
ON public.gamer_tournaments FOR SELECT 
USING (is_active = TRUE);

-- Initial dummy tournament for testing
INSERT INTO public.gamer_tournaments (title, prize_pool, start_time)
VALUES ('Cyber-Neon Open', '$5,000', NOW() + INTERVAL '2 hours');

-- Function to handle gamer_stats initialization
CREATE OR REPLACE FUNCTION public.handle_new_gamer() 
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO public.gamer_stats (user_id)
    VALUES (NEW.id)
    ON CONFLICT (user_id) DO NOTHING;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to create gamer_stats when gamer_mode is activated
-- (Assuming we'll call this manually or via a profile update)

-- Notify PostgREST
NOTIFY pgrst, 'reload schema';

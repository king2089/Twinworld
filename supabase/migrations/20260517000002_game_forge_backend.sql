-- Migration 20260517000002_game_forge_backend.sql
-- Create game_dimensions table to store conversational AI compiled games and high scores

CREATE TABLE IF NOT EXISTS public.game_dimensions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    creator_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    prompt TEXT NOT NULL,
    config JSONB NOT NULL,
    high_score INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE public.game_dimensions ENABLE ROW LEVEL SECURITY;

-- Create Policies
DROP POLICY IF EXISTS "Anyone can view compiled game dimensions" ON public.game_dimensions;
CREATE POLICY "Anyone can view compiled game dimensions"
    ON public.game_dimensions FOR SELECT
    USING (true);

DROP POLICY IF EXISTS "Authenticated users can create game dimensions" ON public.game_dimensions;
CREATE POLICY "Authenticated users can create game dimensions"
    ON public.game_dimensions FOR INSERT
    WITH CHECK (auth.uid() = creator_id);

DROP POLICY IF EXISTS "Creators can update their game dimensions" ON public.game_dimensions;
CREATE POLICY "Creators can update their game dimensions"
    ON public.game_dimensions FOR UPDATE
    USING (auth.uid() = creator_id);

DROP POLICY IF EXISTS "Creators can delete their game dimensions" ON public.game_dimensions;
CREATE POLICY "Creators can delete their game dimensions"
    ON public.game_dimensions FOR DELETE
    USING (auth.uid() = creator_id);

-- Helper RPC function to sync and update game scores securely
CREATE OR REPLACE FUNCTION public.sync_game_high_score(
    p_dimension_id UUID,
    p_score INTEGER
)
RETURNS VOID AS $$
BEGIN
    UPDATE public.game_dimensions
    SET high_score = GREATEST(high_score, p_score),
        updated_at = NOW()
    WHERE id = p_dimension_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

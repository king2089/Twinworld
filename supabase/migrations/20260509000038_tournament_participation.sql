-- Create Tournament Participants Table
CREATE TABLE IF NOT EXISTS public.tournament_participants (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    tournament_id UUID NOT NULL REFERENCES public.gamer_tournaments(id) ON DELETE CASCADE,
    paid_amount DECIMAL(10,2) DEFAULT 0.00,
    joined_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(user_id, tournament_id) -- User can only join a tournament once
);

-- Enable RLS
ALTER TABLE public.tournament_participants ENABLE ROW LEVEL SECURITY;

-- Policies
CREATE POLICY "Users can view their own participations" 
ON public.tournament_participants FOR SELECT 
USING (auth.uid() = user_id);

CREATE POLICY "Users can join tournaments" 
ON public.tournament_participants FOR INSERT 
WITH CHECK (auth.uid() = user_id);

-- Logic to deduct entry fee (RPC or Trigger)
-- For now, we'll handle the deduction in the app logic but we need the table to persist the state.

-- Notify PostgREST
NOTIFY pgrst, 'reload schema';

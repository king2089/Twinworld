-- Add AI monetization columns to videos table
ALTER TABLE public.videos 
ADD COLUMN IF NOT EXISTS ai_summary_locked BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS ai_unlock_price NUMERIC DEFAULT 0.50;

-- Create table to store the actual AI summaries
CREATE TABLE IF NOT EXISTS public.story_ai_summaries (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  story_id UUID REFERENCES public.videos(id) ON DELETE CASCADE,
  summary_text TEXT NOT NULL,
  context_tags JSONB DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(story_id)
);

-- Enable RLS
ALTER TABLE public.story_ai_summaries ENABLE ROW LEVEL SECURITY;

-- Create table to track who has unlocked the summaries
CREATE TABLE IF NOT EXISTS public.story_ai_unlocks (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  story_id UUID REFERENCES public.videos(id) ON DELETE CASCADE,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  price_paid NUMERIC NOT NULL,
  unlocked_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(story_id, user_id)
);

-- Enable RLS
ALTER TABLE public.story_ai_unlocks ENABLE ROW LEVEL SECURITY;

-- Policies
DO $$ 
BEGIN
  DROP POLICY IF EXISTS "Anyone can read unlocks" ON public.story_ai_unlocks;
  DROP POLICY IF EXISTS "Users can see their unlocked summaries" ON public.story_ai_summaries;
END $$;

CREATE POLICY "Anyone can read unlocks" ON public.story_ai_unlocks FOR SELECT USING (true);
CREATE POLICY "Users can see their unlocked summaries" ON public.story_ai_summaries FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM public.story_ai_unlocks u 
    WHERE u.story_id = story_ai_summaries.story_id AND u.user_id = auth.uid()
  ) OR 
  EXISTS (
    SELECT 1 FROM public.videos v 
    WHERE v.id = story_ai_summaries.story_id AND v.user_id = auth.uid()
  )
);

-- RPC for unlocking AI Summary
CREATE OR REPLACE FUNCTION unlock_story_ai(target_story_id UUID, buyer_id UUID)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_story RECORD;
  v_price NUMERIC;
  v_buyer_balance NUMERIC;
BEGIN
  -- Get story details
  SELECT * INTO v_story FROM public.videos WHERE id = target_story_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Story not found';
  END IF;

  v_price := COALESCE(v_story.ai_unlock_price, 0.50);

  -- Check buyer balance
  SELECT twin_credits INTO v_buyer_balance FROM public.wallets WHERE user_id = buyer_id;
  IF v_buyer_balance < v_price THEN
    RAISE EXCEPTION 'Insufficient Twin Credits';
  END IF;

  -- Deduct from buyer
  UPDATE public.wallets 
  SET twin_credits = twin_credits - v_price 
  WHERE user_id = buyer_id;

  -- Credit creator
  UPDATE public.wallets 
  SET balance = balance + v_price 
  WHERE user_id = v_story.user_id;

  -- Record transaction
  INSERT INTO public.transactions (
    sender_id, receiver_id, amount, currency, transaction_type, status, metadata
  ) VALUES (
    buyer_id, v_story.user_id, v_price, 'TC', 'story_ai_unlock', 'completed', 
    jsonb_build_object('story_id', target_story_id)
  );

  -- Record unlock
  INSERT INTO public.story_ai_unlocks (story_id, user_id, price_paid)
  VALUES (target_story_id, buyer_id, v_price)
  ON CONFLICT DO NOTHING;

  RETURN jsonb_build_object('success', true, 'message', 'AI Summary Unlocked');
END;
$$;

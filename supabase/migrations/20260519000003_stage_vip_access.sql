-- v3.2.4: Next-Gen AI Stage (Sextant V3) Registry & Priority Queue Schema
-- Creates stage_vip_access registry to prioritize processing order for premium AI synthesis.

-- 1. Create table with columns for access control, queue rankings, and capability weight multipliers
CREATE TABLE IF NOT EXISTS public.stage_vip_access (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE UNIQUE,
  status TEXT CHECK (status IN ('PENDING', 'GRANTED', 'SUSPENDED')) DEFAULT 'PENDING',
  resonance_multiplier NUMERIC DEFAULT 1.0,
  queue_position SERIAL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- 2. Enable Row-Level Security (RLS)
ALTER TABLE public.stage_vip_access ENABLE ROW LEVEL SECURITY;

-- 3. RLS Policies
DROP POLICY IF EXISTS "Users can view own VIP stage access request." ON public.stage_vip_access;
CREATE POLICY "Users can view own VIP stage access request."
  ON public.stage_vip_access
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can create own VIP stage access request." ON public.stage_vip_access;
CREATE POLICY "Users can create own VIP stage access request."
  ON public.stage_vip_access
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Admins can manage all VIP stage access requests." ON public.stage_vip_access;
CREATE POLICY "Admins can manage all VIP stage access requests."
  ON public.stage_vip_access
  FOR ALL
  TO authenticated, service_role
  USING (
    auth.uid() = '00000000-0000-0000-0000-000000000000' OR -- Admin UUID bypass placeholder
    (SELECT username FROM public.profiles WHERE id = auth.uid()) = 'kendall'
  );

-- 4. Queue multiplier function based on active profile capabilities
CREATE OR REPLACE FUNCTION public.calculate_stage_priority_multiplier()
RETURNS trigger AS $$
DECLARE
  is_artist_val BOOLEAN;
  is_creator_val BOOLEAN;
  is_gamer_val BOOLEAN;
  is_blogger_val BOOLEAN;
BEGIN
  -- Fetch capabilities flags from profiles
  SELECT 
    is_artist, is_creator, is_gamer, is_blogger 
  INTO 
    is_artist_val, is_creator_val, is_gamer_val, is_blogger_val
  FROM public.profiles 
  WHERE id = NEW.user_id;

  -- Apply multipliers: Creators (1.5x), Artists (1.3x), Gamers (1.2x), Bloggers (1.1x)
  IF is_creator_val THEN
    NEW.resonance_multiplier := 1.5;
  ELSIF is_artist_val THEN
    NEW.resonance_multiplier := 1.3;
  ELSIF is_gamer_val THEN
    NEW.resonance_multiplier := 1.2;
  ELSIF is_blogger_val THEN
    NEW.resonance_multiplier := 1.1;
  ELSE
    NEW.resonance_multiplier := 1.0;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Recreate trigger atomically
DROP TRIGGER IF EXISTS on_vip_stage_request_created ON public.stage_vip_access;
CREATE TRIGGER on_vip_stage_request_created
  BEFORE INSERT ON public.stage_vip_access
  FOR EACH ROW EXECUTE FUNCTION public.calculate_stage_priority_multiplier();

-- 5. Force schema cache update
NOTIFY pgrst, 'reload schema';

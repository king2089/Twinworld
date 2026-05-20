-- v3.2.8: Next-Gen AI Stage Follower Tester Validation Gate
-- Automatically grants tester access if the user has 2,000+ followers, else keeps as PENDING.

CREATE OR REPLACE FUNCTION public.calculate_stage_priority_multiplier()
RETURNS trigger AS $$
DECLARE
  is_artist_val BOOLEAN;
  is_creator_val BOOLEAN;
  is_gamer_val BOOLEAN;
  is_blogger_val BOOLEAN;
  follower_count_val BIGINT;
BEGIN
  -- 1. Fetch capabilities flags from profiles
  SELECT 
    is_artist, is_creator, is_gamer, is_blogger 
  INTO 
    is_artist_val, is_creator_val, is_gamer_val, is_blogger_val
  FROM public.profiles 
  WHERE id = NEW.user_id;

  -- 2. Count current followers of the user requesting access
  SELECT COUNT(*) INTO follower_count_val 
  FROM public.follows 
  WHERE following_id = NEW.user_id;

  -- 3. Auto-approve as Tester if they meet the 2,000 follower threshold or are a developer/owner, else queue as PENDING
  IF follower_count_val >= 2000 OR 
     (SELECT username FROM public.profiles WHERE id = NEW.user_id) IN ('kendall', 'hoodtv') OR
     NEW.user_id = '6c845bf5-cccf-4f3e-a155-8b8c60cab073' THEN
    NEW.status := 'GRANTED';
  ELSE
    NEW.status := 'PENDING';
  END IF;

  -- 4. Apply priority resonance multipliers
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

-- Reload PostgREST schema cache
NOTIFY pgrst, 'reload schema';

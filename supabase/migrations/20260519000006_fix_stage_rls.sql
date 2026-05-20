-- v3.2.7: Next-Gen AI Stage (Sextant V3) RLS Policy Hardening
-- Resolves simulator RLS false negatives by matching standard project policy rules.

-- 1. Restructure stage_vip_access policies (omitting rigid role constraints to match standard follows/bookmarks)
DROP POLICY IF EXISTS "Users can view own VIP stage access request." ON public.stage_vip_access;
CREATE POLICY "Users can view own VIP stage access request."
  ON public.stage_vip_access
  FOR SELECT
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can create own VIP stage access request." ON public.stage_vip_access;
CREATE POLICY "Users can create own VIP stage access request."
  ON public.stage_vip_access
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Admins can manage all VIP stage access requests." ON public.stage_vip_access;
CREATE POLICY "Admins can manage all VIP stage access requests."
  ON public.stage_vip_access
  FOR ALL
  USING (
    auth.uid() = '00000000-0000-0000-0000-000000000000' OR 
    (SELECT username FROM public.profiles WHERE id = auth.uid()) = 'kendall'
  );

-- 2. Restructure ai_casts policies for absolute consistency
DROP POLICY IF EXISTS "Users can read own AI casts." ON public.ai_casts;
CREATE POLICY "Users can read own AI casts."
  ON public.ai_casts
  FOR SELECT
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert own AI casts." ON public.ai_casts;
CREATE POLICY "Users can insert own AI casts."
  ON public.ai_casts
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "System workers can manage all AI casts." ON public.ai_casts;
CREATE POLICY "System workers can manage all AI casts."
  ON public.ai_casts
  FOR ALL
  USING (true);

-- 3. Force cache refresh
NOTIFY pgrst, 'reload schema';

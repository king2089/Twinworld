-- --- TWIN WORLD NEURAL HARDENING: RLS MANIFEST v3.1.0 ---
-- Resolves: Phase 1 Neural Infrastructure Security

-- 1. HARDEN: Public Profiles (Explicitly restricting mutation to owners)
-- While SELECT is public, INSERT/UPDATE/DELETE must be strictly owner-bound.

DROP POLICY IF EXISTS "Users can update their own profiles" ON public.profiles;
CREATE POLICY "Users can update their own profiles"
ON public.profiles FOR UPDATE
TO authenticated
USING (auth.uid() = id)
WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "Users can insert their own profiles" ON public.profiles;
CREATE POLICY "Users can insert their own profiles"
ON public.profiles FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = id);

-- 2. HARDEN: Neural Parameters (Zero-Drift Protection)
-- Ensuring only the authenticated owner can manifest neural state changes.

DROP POLICY IF EXISTS "Users can manage their own neural parameters" ON public.neural_parameters;

CREATE POLICY "Users can view their own neural parameters"
ON public.neural_parameters FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own neural parameters"
ON public.neural_parameters FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own neural parameters"
ON public.neural_parameters FOR UPDATE
TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

-- 3. HARDEN: Security Logs (Read-only for users, System-only for insertion)
-- Users should never be able to mutate their own security logs.

ALTER TABLE public.security_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view their own security logs" ON public.security_logs;
CREATE POLICY "Users can view their own security logs"
ON public.security_logs FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

-- Restricting INSERT/UPDATE on security_logs to service_role only (handled by backend triggers or AI sentries)
DROP POLICY IF EXISTS "System can manifest security logs" ON public.security_logs;
CREATE POLICY "System can manifest security logs"
ON public.security_logs FOR ALL
TO service_role
USING (true)
WITH CHECK (true);

-- 4. FORCE REFRESH: Synchronizing Neural Gates
NOTIFY pgrst, 'reload schema';

-- Allow users to apply for their own Twinworld card; store approved limit metadata
ALTER TABLE public.twin_cards
  ADD COLUMN IF NOT EXISTS credit_limit numeric DEFAULT 0,
  ADD COLUMN IF NOT EXISTS approved_at timestamptz;

DROP POLICY IF EXISTS "Users can insert their own card" ON public.twin_cards;
CREATE POLICY "Users can insert their own card"
ON public.twin_cards FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

NOTIFY pgrst, 'reload schema';

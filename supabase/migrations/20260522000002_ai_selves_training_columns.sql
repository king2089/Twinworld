-- AI Selves: training telemetry columns + UPDATE RLS (fixes silent 0-row updates)

ALTER TABLE public.ai_selves
  ADD COLUMN IF NOT EXISTS training_progress INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS logs JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS model_weights_url TEXT,
  ADD COLUMN IF NOT EXISTS training_error TEXT,
  ADD COLUMN IF NOT EXISTS training_started_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS training_completed_at TIMESTAMPTZ;

COMMENT ON COLUMN public.ai_selves.training_progress IS '0-100 fine-tuning progress for Studio console.';
COMMENT ON COLUMN public.ai_selves.logs IS 'Epoch and system logs shown in Neural Training Console.';
COMMENT ON COLUMN public.ai_selves.model_weights_url IS 'Manifested weights URI when status is ready.';
COMMENT ON COLUMN public.ai_selves.training_error IS 'Last training failure message when status is failed.';

-- Backfill in-progress rows
UPDATE public.ai_selves
SET training_progress = COALESCE(training_progress, 10)
WHERE status = 'training' AND (training_progress IS NULL OR training_progress = 0);

DROP POLICY IF EXISTS "Users can update their own ai selves" ON public.ai_selves;
CREATE POLICY "Users can update their own ai selves"
ON public.ai_selves FOR UPDATE
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

NOTIFY pgrst, 'reload schema';

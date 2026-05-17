-- Sync Creator Reach Trigger: Automatically update creator eligibility metrics on video views
-- This ensures each view counts towards the 1,000 views program eligibility tier dynamically.

-- Securely transition legacy relation (view or table) into a preserved legacy view if it exists
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 
        FROM pg_class c
        JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname = 'public' AND c.relname = 'creator_program_eligibility'
    ) THEN
        IF (SELECT c.relkind = 'v' FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = 'public' AND c.relname = 'creator_program_eligibility') THEN
            ALTER VIEW public.creator_program_eligibility RENAME TO creator_program_eligibility_legacy;
        ELSE
            ALTER TABLE public.creator_program_eligibility RENAME TO creator_program_eligibility_legacy;
        END IF;
    END IF;
EXCEPTION
    WHEN OTHERS THEN
        RAISE NOTICE 'Relation rename bypassed: %', SQLERRM;
END;
$$;

-- Ensure creator_program_eligibility table exists
CREATE TABLE IF NOT EXISTS public.creator_program_eligibility (
    user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    current_reach bigint DEFAULT 0,
    is_eligible boolean DEFAULT false,
    created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- RLS Settings (ensure public read is active for proper frontend fetching)
ALTER TABLE public.creator_program_eligibility ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow public read creator eligibility" ON public.creator_program_eligibility;
CREATE POLICY "Allow public read creator eligibility" 
ON public.creator_program_eligibility FOR SELECT 
TO public 
USING (true);

DROP POLICY IF EXISTS "Allow authenticated upsert creator eligibility" ON public.creator_program_eligibility;
CREATE POLICY "Allow authenticated upsert creator eligibility" 
ON public.creator_program_eligibility FOR ALL 
TO authenticated 
USING (true) 
WITH CHECK (true);

-- Creator reach trigger function body
CREATE OR REPLACE FUNCTION public.sync_creator_reach()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'auth', 'extensions', 'pg_temp'
AS $$
DECLARE
    v_creator_id uuid;
    v_total_views bigint;
BEGIN
    -- Identify creator
    IF (TG_OP = 'DELETE') THEN
        v_creator_id := OLD.user_id;
    ELSE
        v_creator_id := NEW.user_id;
    END IF;

    IF v_creator_id IS NULL THEN
        IF (TG_OP = 'DELETE') THEN RETURN OLD; ELSE RETURN NEW; END IF;
    END IF;

    -- Sum views across all organic videos owned by creator
    SELECT COALESCE(SUM(views), 0)
    INTO v_total_views
    FROM public.videos
    WHERE user_id = v_creator_id;

    -- Upsert eligibility details
    INSERT INTO public.creator_program_eligibility (user_id, current_reach, is_eligible, updated_at)
    VALUES (v_creator_id, v_total_views, (v_total_views >= 1000), NOW())
    ON CONFLICT (user_id) DO UPDATE SET
        current_reach = EXCLUDED.current_reach,
        is_eligible = EXCLUDED.is_eligible,
        updated_at = NOW();

    IF (TG_OP = 'DELETE') THEN
        RETURN OLD;
    ELSE
        RETURN NEW;
    END IF;
END;
$$;

-- Bind trigger to videos table
DROP TRIGGER IF EXISTS trg_sync_creator_reach ON public.videos;

CREATE TRIGGER trg_sync_creator_reach
AFTER INSERT OR UPDATE OF views OR DELETE
ON public.videos
FOR EACH ROW
EXECUTE FUNCTION public.sync_creator_reach();

-- Reload schema notification
NOTIFY pgrst, 'reload schema';

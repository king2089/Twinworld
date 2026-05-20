-- Create public.twin_tv_media table
CREATE TABLE IF NOT EXISTS public.twin_tv_media (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    creator_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    thumbnail_url TEXT,
    media_url TEXT NOT NULL,
    type VARCHAR(50) DEFAULT 'movie', -- movie, show
    duration INTEGER NOT NULL, -- in seconds
    views BIGINT DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Create public.twin_tv_ai_edits table
CREATE TABLE IF NOT EXISTS public.twin_tv_ai_edits (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
    status VARCHAR(50) DEFAULT 'queued', -- queued, rendering, completed, failed
    prompt TEXT NOT NULL,
    raw_clips JSONB DEFAULT '[]'::jsonb,
    output_url TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Enable RLS
ALTER TABLE public.twin_tv_media ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.twin_tv_ai_edits ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Public read all twin_tv_media" ON public.twin_tv_media;
DROP POLICY IF EXISTS "Creators insert twin_tv_media" ON public.twin_tv_media;
DROP POLICY IF EXISTS "Users read their own twin_tv_ai_edits" ON public.twin_tv_ai_edits;
DROP POLICY IF EXISTS "Users insert twin_tv_ai_edits" ON public.twin_tv_ai_edits;

-- RLS Policies
CREATE POLICY "Public read all twin_tv_media" ON public.twin_tv_media
    FOR SELECT USING (true);

CREATE POLICY "Creators insert twin_tv_media" ON public.twin_tv_media
    FOR INSERT TO authenticated WITH CHECK (auth.uid() = creator_id);

CREATE POLICY "Users read their own twin_tv_ai_edits" ON public.twin_tv_ai_edits
    FOR SELECT TO authenticated USING (auth.uid() = user_id);

CREATE POLICY "Users insert twin_tv_ai_edits" ON public.twin_tv_ai_edits
    FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

-- Attach the 5% ad-revenue trigger to public.twin_tv_media views
CREATE OR REPLACE FUNCTION public.sync_twin_tv_ad_share()
RETURNS TRIGGER AS $$
DECLARE
    v_views_diff bigint;
    v_payout_amount decimal(12,4);
BEGIN
    IF NEW.views > COALESCE(OLD.views, 0) THEN
        v_views_diff := NEW.views - COALESCE(OLD.views, 0);
        -- $0.0050 payout per view
        v_payout_amount := v_views_diff * 0.0050;

        IF v_payout_amount > 0 THEN
            INSERT INTO public.gamer_stats (user_id, current_balance, updated_at)
            VALUES (NEW.creator_id, v_payout_amount, NOW())
            ON CONFLICT (user_id) DO UPDATE SET
                current_balance = public.gamer_stats.current_balance + EXCLUDED.current_balance,
                updated_at = NOW();
        END IF;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Recreate trigger atomically
DROP TRIGGER IF EXISTS trg_sync_twin_tv_ad_share ON public.twin_tv_media;
CREATE TRIGGER trg_sync_twin_tv_ad_share
AFTER UPDATE OF views
ON public.twin_tv_media
FOR EACH ROW
EXECUTE FUNCTION public.sync_twin_tv_ad_share();

-- Notify PGRST
NOTIFY pgrst, 'reload schema';

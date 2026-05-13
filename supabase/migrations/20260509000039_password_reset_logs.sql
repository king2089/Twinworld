-- Password Reset Tracking Table
CREATE TABLE IF NOT EXISTS public.password_reset_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    email TEXT NOT NULL,
    requested_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    completed_at TIMESTAMP WITH TIME ZONE,
    status TEXT DEFAULT 'PENDING' -- 'PENDING', 'COMPLETED', 'FAILED'
);

-- Enable RLS
ALTER TABLE public.password_reset_logs ENABLE ROW LEVEL SECURITY;

-- Policies
CREATE POLICY "Users view own reset logs" ON public.password_reset_logs FOR SELECT USING (auth.uid() = user_id);

-- Version Changelog Update
INSERT INTO public.system_updates (version, title, description, category)
VALUES ('v2.2.4-beta.1', 'Neural Password Recovery', 'Implemented conversational password reset flow via Twin AI with real-time Supabase Auth synchronization.', 'SECURITY');

NOTIFY pgrst, 'reload schema';

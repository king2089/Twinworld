-- Create Handshakes table for device pairing
CREATE TABLE IF NOT EXISTS public.handshakes (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
    code text NOT NULL,
    expires_at timestamp with time zone DEFAULT (now() + interval '5 minutes') NOT NULL,
    status text DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'expired')),
    created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- RLS for handshakes
ALTER TABLE public.handshakes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage their own handshakes" 
ON public.handshakes FOR ALL 
USING (auth.uid() = user_id);

-- Function to generate handshake code
CREATE OR REPLACE FUNCTION public.generate_handshake_code(p_user_id uuid)
RETURNS text AS $$
DECLARE
    v_code text;
BEGIN
    -- Generate a 6-digit code
    v_code := lpad(floor(random() * 1000000)::text, 6, '0');
    
    INSERT INTO public.handshakes (user_id, code)
    VALUES (p_user_id, v_code);
    
    RETURN v_code;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

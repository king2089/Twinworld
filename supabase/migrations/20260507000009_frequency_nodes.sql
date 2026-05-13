-- Create Frequency Nodes table for device management
CREATE TABLE IF NOT EXISTS public.frequency_nodes (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
    node_name text NOT NULL,
    node_type text DEFAULT 'mobile', -- 'mobile', 'desktop', 'web', 'tablet'
    last_sync timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
    is_active boolean DEFAULT true,
    ip_address text,
    created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- RLS for frequency_nodes
ALTER TABLE public.frequency_nodes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own nodes" 
ON public.frequency_nodes FOR SELECT 
USING (auth.uid() = user_id);

CREATE POLICY "Users can disconnect their own nodes" 
ON public.frequency_nodes FOR DELETE 
USING (auth.uid() = user_id);

-- Function to record node sync
CREATE OR REPLACE FUNCTION public.record_node_sync(p_user_id uuid, p_node_name text, p_node_type text, p_ip text)
RETURNS uuid AS $$
DECLARE
    v_node_id uuid;
BEGIN
    INSERT INTO public.frequency_nodes (user_id, node_name, node_type, ip_address, last_sync)
    VALUES (p_user_id, p_node_name, p_node_type, p_ip, now())
    ON CONFLICT (id) DO UPDATE -- This assumes we might pass an ID if we have one
    SET last_sync = now(), ip_address = p_ip
    RETURNING id INTO v_node_id;
    
    RETURN v_node_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- web_telemetry manifestation
CREATE TABLE IF NOT EXISTS web_telemetry (
    id UUID DEFAULT extensions.uuid_generate_v4() PRIMARY KEY,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    event TEXT NOT NULL,
    type TEXT,
    target_id TEXT,
    user_agent TEXT,
    is_mobile BOOLEAN,
    metadata JSONB DEFAULT '{}'::jsonb
);

-- Enable RLS
ALTER TABLE web_telemetry ENABLE ROW LEVEL SECURITY;

-- Allow anonymous inserts (Neural Heartbeat)
DROP POLICY IF EXISTS "Allow anonymous inserts" ON web_telemetry;
CREATE POLICY "Allow anonymous inserts" ON web_telemetry
FOR INSERT WITH CHECK (true);

-- Allow authenticated users to read logs
DROP POLICY IF EXISTS "Allow authenticated reads" ON web_telemetry;
CREATE POLICY "Allow authenticated reads" ON web_telemetry
FOR SELECT USING (auth.role() = 'authenticated');

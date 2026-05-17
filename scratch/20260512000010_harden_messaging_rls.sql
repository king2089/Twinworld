-- Harden Messaging RLS: v2.9.1 Privacy & Signaling Parity
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;

-- Allow users to send messages as themselves
DROP POLICY IF EXISTS "Users can manifest messages as themselves" ON messages;
CREATE POLICY "Users can manifest messages as themselves" 
ON messages FOR INSERT 
TO authenticated 
WITH CHECK (auth.uid() = sender_id);

-- Allow users to view their own neural transmissions (Sent or Received)
DROP POLICY IF EXISTS "Users can intercept their own transmissions" ON messages;
CREATE POLICY "Users can intercept their own transmissions" 
ON messages FOR SELECT 
TO authenticated 
USING (auth.uid() = sender_id OR auth.uid() = receiver_id);

-- Allow users to update their own messages (for unsend/read receipts)
DROP POLICY IF EXISTS "Users can update their own transmissions" ON messages;
CREATE POLICY "Users can update their own transmissions" 
ON messages FOR UPDATE 
TO authenticated 
USING (auth.uid() = sender_id OR auth.uid() = receiver_id);

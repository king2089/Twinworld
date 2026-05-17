-- Harden Notifications RLS: v2.9.1 Neural Link Stability
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;

-- Allow authenticated users to manifest notifications for others
DROP POLICY IF EXISTS "notifications_insert_authenticated_sender" ON notifications;
CREATE POLICY "notifications_insert_authenticated_sender" 
ON notifications FOR INSERT 
TO authenticated 
WITH CHECK (
    COALESCE(sender_id, actor_id) = auth.uid() 
    AND user_id IS NOT NULL
);

-- Allow users to read their own notifications
DROP POLICY IF EXISTS "Users can read their own notifications" ON notifications;
CREATE POLICY "Users can read their own notifications" 
ON notifications FOR SELECT 
TO authenticated 
USING (user_id = auth.uid());

-- Allow users to update their own notifications (mark as read)
DROP POLICY IF EXISTS "Users can update their own notifications" ON notifications;
CREATE POLICY "Users can update their own notifications" 
ON notifications FOR UPDATE 
TO authenticated 
USING (user_id = auth.uid());

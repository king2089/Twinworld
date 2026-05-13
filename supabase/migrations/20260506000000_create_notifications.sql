-- Create notifications table
CREATE TABLE public.notifications (
  id uuid NOT NULL DEFAULT gen_random_uuid (),
  user_id uuid NOT NULL,
  actor_id uuid NULL,
  type text NOT NULL,
  reference_id uuid NULL,
  message text NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  is_read boolean NOT NULL DEFAULT false,
  sender_id uuid NULL,
  metadata jsonb NULL DEFAULT '{}'::jsonb,
  video_id uuid NULL,
  CONSTRAINT notifications_pkey PRIMARY KEY (id),
  CONSTRAINT notifications_actor_id_fkey FOREIGN KEY (actor_id) REFERENCES profiles (id) ON DELETE CASCADE,
  CONSTRAINT notifications_sender_id_fkey FOREIGN KEY (sender_id) REFERENCES profiles (id) ON DELETE SET NULL,
  CONSTRAINT notifications_user_id_fkey FOREIGN KEY (user_id) REFERENCES profiles (id) ON DELETE CASCADE,
  CONSTRAINT notifications_video_id_fkey FOREIGN KEY (video_id) REFERENCES videos (id) ON DELETE SET NULL
) TABLESPACE pg_default;

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_notifications_notifications_actor_id_fkey_fk ON public.notifications USING btree (actor_id) TABLESPACE pg_default;
CREATE INDEX IF NOT EXISTS idx_notifications_notifications_sender_id_fkey_fk ON public.notifications USING btree (sender_id) TABLESPACE pg_default;
CREATE INDEX IF NOT EXISTS idx_notifications_notifications_user_id_fkey_fk ON public.notifications USING btree (user_id) TABLESPACE pg_default;
CREATE INDEX IF NOT EXISTS idx_notifications_notifications_video_id_fkey_fk ON public.notifications USING btree (video_id) TABLESPACE pg_default;

-- Enable RLS
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- Create policies
CREATE POLICY "Users can view their own notifications" ON public.notifications
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "System and users can create notifications" ON public.notifications
  FOR INSERT WITH CHECK (true);

CREATE POLICY "Users can update their own notifications" ON public.notifications
  FOR UPDATE USING (auth.uid() = user_id);

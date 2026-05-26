-- Enable public go-live via OTA preorder_launch_flags (client default also true in preorderConfig).

UPDATE public.system_updates
SET
  description = COALESCE(description, '') || ' Twin Live broadcast enabled.',
  release_notes = COALESCE(release_notes, '{}'::jsonb) || jsonb_build_object(
    'preorder_launch_flags', COALESCE(release_notes->'preorder_launch_flags', '{}'::jsonb)
      || jsonb_build_object('live_broadcast', true)
  )
WHERE version = '2.9.9' AND branch = 'production';

NOTIFY pgrst, 'reload schema';

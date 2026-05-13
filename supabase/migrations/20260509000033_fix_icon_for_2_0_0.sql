UPDATE public.system_updates SET icon = 'video-outline' WHERE version = '2.0.0';
NOTIFY pgrst, 'reload schema';

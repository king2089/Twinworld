-- --- SYSTEM ASSETS MANIFEST v2.8.5 ---
-- Ensures the system_assets bucket exists for placeholders and hums

INSERT INTO storage.buckets (id, name, public)
VALUES ('system_assets', 'system_assets', true)
ON CONFLICT (id) DO UPDATE SET public = true;

-- Allow Public Access to view system assets
DROP POLICY IF EXISTS "Public System Assets Access" ON storage.objects;
CREATE POLICY "Public System Assets Access" ON storage.objects
FOR SELECT USING (bucket_id = 'system_assets');

-- Diagnostic: Verify existence of current_app_update view
GRANT SELECT ON public.current_app_update TO authenticated, anon;
GRANT SELECT ON public.system_updates TO authenticated, anon;

NOTIFY pgrst, 'reload schema';

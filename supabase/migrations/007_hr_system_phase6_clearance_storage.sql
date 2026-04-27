-- =====================================================================
-- HR Management System — Phase 6: Clearance certificates storage
-- =====================================================================
-- Private bucket for signed offboarding / experience certificates.
--
-- Path layout:  clearance-certificates/<employee_id>/<clearance_id>/<filename>
--
-- Read access: admin, the employee themselves (so they can re-download
-- their own experience certificate after leaving), and managers for
-- their direct reports.
-- =====================================================================

BEGIN;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'clearance-certificates',
  'clearance-certificates',
  false,
  10485760,
  ARRAY['application/pdf']
)
ON CONFLICT (id) DO UPDATE SET
  public             = EXCLUDED.public,
  file_size_limit    = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "clearance_cert_admin_all"        ON storage.objects;
DROP POLICY IF EXISTS "clearance_cert_manager_read"     ON storage.objects;
DROP POLICY IF EXISTS "clearance_cert_employee_read"    ON storage.objects;

CREATE POLICY "clearance_cert_admin_all" ON storage.objects FOR ALL
  USING (
    bucket_id = 'clearance-certificates'
    AND get_my_role() = 'admin'
  )
  WITH CHECK (
    bucket_id = 'clearance-certificates'
    AND get_my_role() = 'admin'
  );

CREATE POLICY "clearance_cert_manager_read" ON storage.objects FOR SELECT
  USING (
    bucket_id = 'clearance-certificates'
    AND get_my_role() = 'manager'
    AND (
      (storage.foldername(name))[1] = get_my_employee_id()::text
      OR (storage.foldername(name))[1] IN (
        SELECT id::text FROM employees WHERE manager_id = get_my_employee_id()
      )
    )
  );

CREATE POLICY "clearance_cert_employee_read" ON storage.objects FOR SELECT
  USING (
    bucket_id = 'clearance-certificates'
    AND (storage.foldername(name))[1] = get_my_employee_id()::text
  );

COMMIT;

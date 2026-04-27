-- =====================================================================
-- HR Management System — Phase 5: Documents storage bucket + policies
-- =====================================================================
-- Creates a private `employee-documents` bucket for signed PDF copies of
-- NDAs, compliance acks, handbook signatures and similar agreements.
--
-- Path layout enforced by the UI:
--   employee-documents/<employee_id>/<document_id>/<filename>
--
-- Policies mirror the table-level RLS on public.employee_documents.
-- =====================================================================

BEGIN;

-- 1. Bucket — private, max 25 MB, PDFs only.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'employee-documents',
  'employee-documents',
  false,
  26214400,
  ARRAY['application/pdf']
)
ON CONFLICT (id) DO UPDATE SET
  public             = EXCLUDED.public,
  file_size_limit    = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- 2. Drop & recreate idempotently.
DROP POLICY IF EXISTS "edocs_storage_admin_all"        ON storage.objects;
DROP POLICY IF EXISTS "edocs_storage_manager_read"     ON storage.objects;
DROP POLICY IF EXISTS "edocs_storage_employee_rw"      ON storage.objects;

-- Admin: full read/write across the bucket.
CREATE POLICY "edocs_storage_admin_all" ON storage.objects FOR ALL
  USING (
    bucket_id = 'employee-documents'
    AND get_my_role() = 'admin'
  )
  WITH CHECK (
    bucket_id = 'employee-documents'
    AND get_my_role() = 'admin'
  );

-- Manager: read documents for own row + direct reports.
CREATE POLICY "edocs_storage_manager_read" ON storage.objects FOR SELECT
  USING (
    bucket_id = 'employee-documents'
    AND get_my_role() = 'manager'
    AND (
      (storage.foldername(name))[1] = get_my_employee_id()::text
      OR (storage.foldername(name))[1] IN (
        SELECT id::text FROM employees WHERE manager_id = get_my_employee_id()
      )
    )
  );

-- Employee: read & write (upload counter-signed copy) of own folder.
CREATE POLICY "edocs_storage_employee_rw" ON storage.objects FOR ALL
  USING (
    bucket_id = 'employee-documents'
    AND (storage.foldername(name))[1] = get_my_employee_id()::text
  )
  WITH CHECK (
    bucket_id = 'employee-documents'
    AND (storage.foldername(name))[1] = get_my_employee_id()::text
  );

COMMIT;

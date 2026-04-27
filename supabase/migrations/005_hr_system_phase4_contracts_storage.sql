-- =====================================================================
-- HR Management System — Phase 4: Contracts storage bucket + policies
-- =====================================================================
-- Creates a private `contracts` bucket and attaches RLS policies that
-- mirror the row-level rules already on public.contracts:
--   - admin   : full read/write
--   - manager : read for own row + direct reports' contracts
--   - employee: read own contract only
--
-- Path convention enforced by the UI: contracts/<employee_id>/<contract_id>/<filename>
-- Policies inspect the FIRST path segment (employee_id) to authorize.
-- =====================================================================

BEGIN;

-- 1. Bucket — private, max 25 MB, PDFs only.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'contracts',
  'contracts',
  false,
  26214400,
  ARRAY['application/pdf']
)
ON CONFLICT (id) DO UPDATE SET
  public             = EXCLUDED.public,
  file_size_limit    = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- 2. Drop & recreate policies idempotently.
DROP POLICY IF EXISTS "contracts_storage_admin_all"      ON storage.objects;
DROP POLICY IF EXISTS "contracts_storage_manager_read"   ON storage.objects;
DROP POLICY IF EXISTS "contracts_storage_employee_read"  ON storage.objects;

-- 2a. Admin: full access to the contracts bucket.
CREATE POLICY "contracts_storage_admin_all" ON storage.objects FOR ALL
  USING (
    bucket_id = 'contracts'
    AND get_my_role() = 'admin'
  )
  WITH CHECK (
    bucket_id = 'contracts'
    AND get_my_role() = 'admin'
  );

-- 2b. Manager: read contracts for own employee_id or direct reports.
--     Path layout: <employee_id>/<contract_id>/<filename>
CREATE POLICY "contracts_storage_manager_read" ON storage.objects FOR SELECT
  USING (
    bucket_id = 'contracts'
    AND get_my_role() = 'manager'
    AND (
      (storage.foldername(name))[1] = get_my_employee_id()::text
      OR (storage.foldername(name))[1] IN (
        SELECT id::text FROM employees WHERE manager_id = get_my_employee_id()
      )
    )
  );

-- 2c. Employee: read own contract files only.
CREATE POLICY "contracts_storage_employee_read" ON storage.objects FOR SELECT
  USING (
    bucket_id = 'contracts'
    AND (storage.foldername(name))[1] = get_my_employee_id()::text
  );

COMMIT;

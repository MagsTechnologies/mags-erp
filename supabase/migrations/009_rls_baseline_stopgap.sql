-- =============================================================================
-- Migration 009: RLS baseline stopgap
-- =============================================================================
-- Purpose:
--   Drop the `using (true)` SELECT policies created by the baseline schema
--   (`supabase/schema.sql:903-941`) and migration 001 (`shifts`,
--   `employee_shifts`, `company_settings`, `app_settings`). Replace each with
--   a tightened policy of the shape `is_admin() OR <self-service condition>`,
--   so any authenticated employee can no longer read every salary, contract,
--   payroll line, invoice, expense, commission, etc.
--
-- Scope (intentionally narrow — this is a stopgap, not the full RBAC rewrite):
--   - SELECT policies only. INSERT / UPDATE / DELETE policies (already
--     `is_admin()`-gated by baseline + mig 001) are not modified.
--   - No new tables, no new columns, no new helper functions.
--   - No `entity_id` scoping (no `entities` table exists yet — Phase 0 PR-C).
--   - No table-driven RBAC (`auth.has_permission`) yet — Phase 0 PR-D/PR-E.
--   - No pgTAP tests yet — Phase 0 PR-F. This migration ships with a manual
--     leak-test checklist in the PR body instead.
--
-- Audit reference: docs/audits/phase0-baseline.md §4 (the catastrophe) + §12
-- recommended sequencing (this is PR-B).
--
-- Hard rules touched: #2 (no `using (true)` policies). All other hard rules
-- unchanged or unaffected.
--
-- Idempotency: every CREATE POLICY is preceded by DROP POLICY IF EXISTS so
-- this migration can be re-applied without error.
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- 1. Drop the broad `using (true)` SELECT policies on baseline tables.
-- -----------------------------------------------------------------------------
DO $$
DECLARE
  tbl  TEXT;
  tbls TEXT[] := ARRAY[
    'roles','permissions','role_permissions','departments',
    'employees','leave_balances','leave_requests',
    'timesheets','timesheet_entries',
    'projects','project_members','kanban_columns','kanban_cards',
    'card_comments','whiteboards',
    'crm_contacts','crm_activities','crm_notes','crm_deals',
    'clients','invoices','invoice_line_items','payments',
    'payroll_runs','payroll_items','expenses','commissions',
    'announcements','announcement_reads',
    'files','file_versions',
    -- migration 001 additions:
    'shifts','employee_shifts','company_settings','app_settings'
  ];
BEGIN
  FOREACH tbl IN ARRAY tbls LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I', tbl || '_select_authenticated', tbl);
  END LOOP;
END $$;

-- -----------------------------------------------------------------------------
-- 2. Replacement SELECT policies — admin-only configuration / reference tables.
-- -----------------------------------------------------------------------------
-- Legacy RBAC tables. Kept admin-only here; the table-driven RBAC rewrite in
-- a later PR will expose these via `auth.has_permission()` instead.
DROP POLICY IF EXISTS roles_select_admin ON roles;
CREATE POLICY roles_select_admin ON roles
  FOR SELECT TO authenticated USING (is_admin());

DROP POLICY IF EXISTS permissions_select_admin ON permissions;
CREATE POLICY permissions_select_admin ON permissions
  FOR SELECT TO authenticated USING (is_admin());

DROP POLICY IF EXISTS role_permissions_select_admin ON role_permissions;
CREATE POLICY role_permissions_select_admin ON role_permissions
  FOR SELECT TO authenticated USING (is_admin());

-- Org structure: every authenticated user can see departments (needed by the
-- directory and org chart). Not sensitive on its own.
DROP POLICY IF EXISTS departments_select_authenticated ON departments;
CREATE POLICY departments_select_authenticated ON departments
  FOR SELECT TO authenticated USING (true);

-- -----------------------------------------------------------------------------
-- 3. employees: deliberately no replacement here.
-- -----------------------------------------------------------------------------
-- Migration 003 already created `employees_role_select` (admin sees all,
-- manager sees self+reports, employee sees self) and `employees_admin_all`.
-- Once the baseline `employees_select_authenticated` is dropped above,
-- the 003 policies become the effective SELECT path.

-- -----------------------------------------------------------------------------
-- 4. HR self-service tables: admin OR own row.
-- -----------------------------------------------------------------------------
DROP POLICY IF EXISTS leave_balances_select_self ON leave_balances;
CREATE POLICY leave_balances_select_self ON leave_balances
  FOR SELECT TO authenticated
  USING (is_admin() OR employee_id = current_employee_id());

DROP POLICY IF EXISTS leave_requests_select_self ON leave_requests;
CREATE POLICY leave_requests_select_self ON leave_requests
  FOR SELECT TO authenticated
  USING (is_admin() OR employee_id = current_employee_id());

DROP POLICY IF EXISTS timesheets_select_self ON timesheets;
CREATE POLICY timesheets_select_self ON timesheets
  FOR SELECT TO authenticated
  USING (is_admin() OR employee_id = current_employee_id());

DROP POLICY IF EXISTS timesheet_entries_select_self ON timesheet_entries;
CREATE POLICY timesheet_entries_select_self ON timesheet_entries
  FOR SELECT TO authenticated
  USING (
    is_admin()
    OR timesheet_id IN (
      SELECT id FROM timesheets WHERE employee_id = current_employee_id()
    )
  );

-- -----------------------------------------------------------------------------
-- 5. Projects + Kanban: admin OR project member.
-- -----------------------------------------------------------------------------
DROP POLICY IF EXISTS projects_select_member ON projects;
CREATE POLICY projects_select_member ON projects
  FOR SELECT TO authenticated
  USING (
    is_admin()
    OR EXISTS (
      SELECT 1 FROM project_members pm
      WHERE pm.project_id = projects.id
        AND pm.employee_id = current_employee_id()
    )
  );

DROP POLICY IF EXISTS project_members_select_member ON project_members;
CREATE POLICY project_members_select_member ON project_members
  FOR SELECT TO authenticated
  USING (
    is_admin()
    OR employee_id = current_employee_id()
    OR project_id IN (
      SELECT pm2.project_id FROM project_members pm2
      WHERE pm2.employee_id = current_employee_id()
    )
  );

DROP POLICY IF EXISTS kanban_columns_select_member ON kanban_columns;
CREATE POLICY kanban_columns_select_member ON kanban_columns
  FOR SELECT TO authenticated
  USING (
    is_admin()
    OR project_id IN (
      SELECT project_id FROM project_members
      WHERE employee_id = current_employee_id()
    )
  );

DROP POLICY IF EXISTS kanban_cards_select_member ON kanban_cards;
CREATE POLICY kanban_cards_select_member ON kanban_cards
  FOR SELECT TO authenticated
  USING (
    is_admin()
    OR project_id IN (
      SELECT project_id FROM project_members
      WHERE employee_id = current_employee_id()
    )
  );

DROP POLICY IF EXISTS card_comments_select_member ON card_comments;
CREATE POLICY card_comments_select_member ON card_comments
  FOR SELECT TO authenticated
  USING (
    is_admin()
    OR card_id IN (
      SELECT kc.id FROM kanban_cards kc
      WHERE kc.project_id IN (
        SELECT project_id FROM project_members
        WHERE employee_id = current_employee_id()
      )
    )
  );

-- Whiteboards have no project scope and no shared_with array. Stopgap: keep
-- visible to any authenticated user. Tighten under the RBAC PR when we have
-- a per-board ACL or entity scope.
DROP POLICY IF EXISTS whiteboards_select_authenticated ON whiteboards;
CREATE POLICY whiteboards_select_authenticated ON whiteboards
  FOR SELECT TO authenticated USING (true);

-- -----------------------------------------------------------------------------
-- 6. CRM: admin OR record owner.
-- -----------------------------------------------------------------------------
DROP POLICY IF EXISTS crm_contacts_select_owner ON crm_contacts;
CREATE POLICY crm_contacts_select_owner ON crm_contacts
  FOR SELECT TO authenticated
  USING (is_admin() OR owner_id = current_employee_id());

DROP POLICY IF EXISTS crm_activities_select_owner ON crm_activities;
CREATE POLICY crm_activities_select_owner ON crm_activities
  FOR SELECT TO authenticated
  USING (
    is_admin()
    OR performed_by = current_employee_id()
    OR contact_id IN (
      SELECT id FROM crm_contacts WHERE owner_id = current_employee_id()
    )
  );

DROP POLICY IF EXISTS crm_notes_select_owner ON crm_notes;
CREATE POLICY crm_notes_select_owner ON crm_notes
  FOR SELECT TO authenticated
  USING (
    is_admin()
    OR author_id = current_employee_id()
    OR contact_id IN (
      SELECT id FROM crm_contacts WHERE owner_id = current_employee_id()
    )
  );

DROP POLICY IF EXISTS crm_deals_select_owner ON crm_deals;
CREATE POLICY crm_deals_select_owner ON crm_deals
  FOR SELECT TO authenticated
  USING (is_admin() OR owner_id = current_employee_id());

-- -----------------------------------------------------------------------------
-- 7. Billing / Finance: admin only (no self-service path exists today).
-- -----------------------------------------------------------------------------
-- Clients, invoices, invoice line items, payments, payroll runs are
-- finance-team data. Until the RBAC PR introduces `finance_associate` /
-- `bd_rep` permissions, restrict to admin.
DROP POLICY IF EXISTS clients_select_admin ON clients;
CREATE POLICY clients_select_admin ON clients
  FOR SELECT TO authenticated USING (is_admin());

DROP POLICY IF EXISTS invoices_select_admin ON invoices;
CREATE POLICY invoices_select_admin ON invoices
  FOR SELECT TO authenticated USING (is_admin());

DROP POLICY IF EXISTS invoice_line_items_select_admin ON invoice_line_items;
CREATE POLICY invoice_line_items_select_admin ON invoice_line_items
  FOR SELECT TO authenticated USING (is_admin());

DROP POLICY IF EXISTS payments_select_admin ON payments;
CREATE POLICY payments_select_admin ON payments
  FOR SELECT TO authenticated USING (is_admin());

DROP POLICY IF EXISTS payroll_runs_select_admin ON payroll_runs;
CREATE POLICY payroll_runs_select_admin ON payroll_runs
  FOR SELECT TO authenticated USING (is_admin());

-- Payroll items / expenses / commissions: admin OR own row (each employee
-- legitimately needs to see their own pay slip / expense report / commission).
DROP POLICY IF EXISTS payroll_items_select_self ON payroll_items;
CREATE POLICY payroll_items_select_self ON payroll_items
  FOR SELECT TO authenticated
  USING (is_admin() OR employee_id = current_employee_id());

DROP POLICY IF EXISTS expenses_select_self ON expenses;
CREATE POLICY expenses_select_self ON expenses
  FOR SELECT TO authenticated
  USING (is_admin() OR employee_id = current_employee_id());

DROP POLICY IF EXISTS commissions_select_self ON commissions;
CREATE POLICY commissions_select_self ON commissions
  FOR SELECT TO authenticated
  USING (is_admin() OR employee_id = current_employee_id());

-- -----------------------------------------------------------------------------
-- 8. Announcements + reads.
-- -----------------------------------------------------------------------------
-- Announcements are broadcast — every authenticated user should see them.
DROP POLICY IF EXISTS announcements_select_authenticated ON announcements;
CREATE POLICY announcements_select_authenticated ON announcements
  FOR SELECT TO authenticated USING (true);

-- Read-receipts are personal.
DROP POLICY IF EXISTS announcement_reads_select_self ON announcement_reads;
CREATE POLICY announcement_reads_select_self ON announcement_reads
  FOR SELECT TO authenticated
  USING (is_admin() OR employee_id = current_employee_id());

-- -----------------------------------------------------------------------------
-- 9. Files + versions: admin OR uploader OR explicitly shared with.
-- -----------------------------------------------------------------------------
DROP POLICY IF EXISTS files_select_self_or_shared ON files;
CREATE POLICY files_select_self_or_shared ON files
  FOR SELECT TO authenticated
  USING (
    is_admin()
    OR uploaded_by = current_employee_id()
    OR (shared_with IS NOT NULL AND current_employee_id() = ANY (shared_with))
  );

DROP POLICY IF EXISTS file_versions_select_via_file ON file_versions;
CREATE POLICY file_versions_select_via_file ON file_versions
  FOR SELECT TO authenticated
  USING (
    is_admin()
    OR file_id IN (
      SELECT id FROM files
      WHERE uploaded_by = current_employee_id()
         OR (shared_with IS NOT NULL AND current_employee_id() = ANY (shared_with))
    )
  );

-- -----------------------------------------------------------------------------
-- 10. Migration 001 tables.
-- -----------------------------------------------------------------------------
-- Shift catalog: visible to every authenticated user (employees need to see
-- which shifts exist when picking one).
DROP POLICY IF EXISTS shifts_select_authenticated ON shifts;
CREATE POLICY shifts_select_authenticated ON shifts
  FOR SELECT TO authenticated USING (true);

-- Per-employee shift assignments: admin OR own.
DROP POLICY IF EXISTS employee_shifts_select_self ON employee_shifts;
CREATE POLICY employee_shifts_select_self ON employee_shifts
  FOR SELECT TO authenticated
  USING (is_admin() OR employee_id = current_employee_id());

-- Company settings (singleton) and app settings (feature flags / theme):
-- read by app chrome on every page load. Not sensitive enough to gate.
DROP POLICY IF EXISTS company_settings_select_authenticated ON company_settings;
CREATE POLICY company_settings_select_authenticated ON company_settings
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS app_settings_select_authenticated ON app_settings;
CREATE POLICY app_settings_select_authenticated ON app_settings
  FOR SELECT TO authenticated USING (true);

-- -----------------------------------------------------------------------------
-- 11. Sanity check: verify no `using (true)` SELECT policies remain on the
-- sensitive tables we tightened. Deliberate exceptions (`departments`,
-- `whiteboards`, `announcements`, `shifts`, `company_settings`, `app_settings`)
-- are recorded in the comments above.
-- -----------------------------------------------------------------------------
DO $$
DECLARE
  v_count INT;
  v_offenders TEXT;
BEGIN
  SELECT COUNT(*), string_agg(tablename || '.' || policyname, ', ')
  INTO v_count, v_offenders
  FROM pg_policies
  WHERE schemaname = 'public'
    AND cmd = 'SELECT'
    AND qual = 'true'
    AND tablename IN (
      'roles','permissions','role_permissions',
      'employees','leave_balances','leave_requests','timesheets','timesheet_entries',
      'projects','project_members','kanban_columns','kanban_cards','card_comments',
      'crm_contacts','crm_activities','crm_notes','crm_deals',
      'clients','invoices','invoice_line_items','payments',
      'payroll_runs','payroll_items','expenses','commissions',
      'announcement_reads','files','file_versions','employee_shifts'
    );

  IF v_count > 0 THEN
    RAISE EXCEPTION 'RLS stopgap migration left % `using (true)` SELECT polic(y/ies) on sensitive tables: %', v_count, v_offenders;
  END IF;
END $$;

COMMIT;

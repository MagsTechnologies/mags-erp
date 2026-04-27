-- =====================================================================
-- HR Management System — Phase 1: Schema, RLS, helpers, triggers
-- Tungsten for Software Development and AI LLC (MAGS), Amman, Jordan
--
-- This migration is additive on top of the existing schema.sql:
--   - Adds the columns the new HR system needs to the existing `employees`
--     table (entity, division, role, full_name_ar, employment_type, etc.)
--   - Creates 13 new tables to support contracts, documents, issues,
--     clearance, onboarding, notifications and audit logging.
--   - Adds 2 helper functions, RLS policies on every new table,
--     and 5 triggers (auto-onboarding, auto-clearance, auto-document
--     generation, audit logging, compliance auto-flag).
-- =====================================================================

BEGIN;

-- ---------------------------------------------------------------------
-- 0. EXTENSIONS
-- ---------------------------------------------------------------------
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ---------------------------------------------------------------------
-- 1. EXTEND `employees` TABLE
-- The existing employees table only has first_name, last_name, etc.
-- The new spec requires entity/division/role/employment_type and more.
-- Add columns idempotently so this migration is safe to re-run.
-- ---------------------------------------------------------------------

ALTER TABLE employees
  ADD COLUMN IF NOT EXISTS full_name_ar              TEXT,
  ADD COLUMN IF NOT EXISTS photo_url                 TEXT,
  ADD COLUMN IF NOT EXISTS personal_email            TEXT,
  ADD COLUMN IF NOT EXISTS entity                    TEXT,
  ADD COLUMN IF NOT EXISTS division                  TEXT,
  ADD COLUMN IF NOT EXISTS job_title_ar              TEXT,
  ADD COLUMN IF NOT EXISTS manager_id                UUID REFERENCES employees(id),
  ADD COLUMN IF NOT EXISTS employment_type           TEXT DEFAULT 'full_time',
  ADD COLUMN IF NOT EXISTS probation_end_date        DATE,
  ADD COLUMN IF NOT EXISTS work_location             TEXT,
  ADD COLUMN IF NOT EXISTS nationality               TEXT,
  ADD COLUMN IF NOT EXISTS national_id               TEXT,
  ADD COLUMN IF NOT EXISTS bank_name                 TEXT,
  ADD COLUMN IF NOT EXISTS iban                      TEXT,
  ADD COLUMN IF NOT EXISTS emergency_contact_name    TEXT,
  ADD COLUMN IF NOT EXISTS emergency_contact_phone   TEXT,
  ADD COLUMN IF NOT EXISTS role                      TEXT NOT NULL DEFAULT 'employee',
  ADD COLUMN IF NOT EXISTS user_id                   UUID;

-- Backfill `entity` so existing employees default to MAGS parent.
UPDATE employees SET entity = 'mags' WHERE entity IS NULL;

-- Lock down enumerated values via CHECK constraints (drop-then-add to be idempotent).
ALTER TABLE employees DROP CONSTRAINT IF EXISTS employees_entity_check;
ALTER TABLE employees ADD  CONSTRAINT employees_entity_check
  CHECK (entity IN ('mags','blackstone','zlend','bsds','juva','zrg'));

ALTER TABLE employees DROP CONSTRAINT IF EXISTS employees_division_check;
ALTER TABLE employees ADD  CONSTRAINT employees_division_check
  CHECK (division IS NULL OR division IN ('technologies','strategies','studio','operations','executive'));

ALTER TABLE employees DROP CONSTRAINT IF EXISTS employees_employment_type_check;
ALTER TABLE employees ADD  CONSTRAINT employees_employment_type_check
  CHECK (employment_type IN ('full_time','part_time','contract','freelance','commission_only'));

ALTER TABLE employees DROP CONSTRAINT IF EXISTS employees_role_check;
ALTER TABLE employees ADD  CONSTRAINT employees_role_check
  CHECK (role IN ('admin','manager','employee'));

ALTER TABLE employees DROP CONSTRAINT IF EXISTS employees_work_location_check;
ALTER TABLE employees ADD  CONSTRAINT employees_work_location_check
  CHECK (work_location IS NULL OR work_location IN ('office_amman','remote','hybrid','us_remote'));

-- Make entity NOT NULL now that backfill is done.
ALTER TABLE employees ALTER COLUMN entity SET NOT NULL;

-- Required indexes for FK columns and common filters.
CREATE INDEX IF NOT EXISTS employees_user_id_idx     ON employees(user_id);
CREATE INDEX IF NOT EXISTS employees_manager_id_idx  ON employees(manager_id);
CREATE INDEX IF NOT EXISTS employees_entity_idx      ON employees(entity);
CREATE INDEX IF NOT EXISTS employees_status_idx      ON employees(status);
CREATE INDEX IF NOT EXISTS employees_role_idx        ON employees(role);

-- ---------------------------------------------------------------------
-- 2. HELPER FUNCTIONS — current user's employee_id and role
-- Used by every RLS policy below. SECURITY DEFINER so RLS doesn't
-- recursively block the lookup.
-- ---------------------------------------------------------------------

CREATE OR REPLACE FUNCTION get_my_employee_id()
RETURNS UUID
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT id FROM employees WHERE user_id = auth.uid() LIMIT 1
$$;

CREATE OR REPLACE FUNCTION get_my_role()
RETURNS TEXT
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT role FROM employees WHERE user_id = auth.uid() LIMIT 1
$$;

-- ---------------------------------------------------------------------
-- 3. CONTRACTS
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS contracts (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id           UUID NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  contract_type         TEXT NOT NULL CHECK (contract_type IN
                          ('employment','freelance','consulting','internship',
                           'commission_only_agent','affiliate_partner')),
  entity                TEXT NOT NULL CHECK (entity IN
                          ('mags','blackstone','zlend','bsds','juva','zrg')),
  title                 TEXT,
  start_date            DATE NOT NULL,
  end_date              DATE,
  salary                NUMERIC(12,2),
  currency              TEXT NOT NULL DEFAULT 'JOD' CHECK (currency IN ('JOD','USD','AED')),
  commission_structure  JSONB,
  benefits              JSONB,
  probation_days        INT DEFAULT 90,
  renewal_date          DATE,
  notice_period_days    INT DEFAULT 30,
  status                TEXT NOT NULL DEFAULT 'draft' CHECK (status IN
                          ('draft','pending_signature','active','expired','terminated','renewed')),
  contract_file_url     TEXT,
  version               INT NOT NULL DEFAULT 1,
  parent_contract_id    UUID REFERENCES contracts(id),
  governed_by           TEXT NOT NULL DEFAULT 'Jordanian Law'
                          CHECK (governed_by IN ('Jordanian Law','Florida Law','UAE Law')),
  notes                 TEXT,
  created_by            UUID REFERENCES employees(id),
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS contracts_employee_id_idx ON contracts(employee_id);
CREATE INDEX IF NOT EXISTS contracts_status_idx      ON contracts(status);
CREATE INDEX IF NOT EXISTS contracts_end_date_idx    ON contracts(end_date) WHERE end_date IS NOT NULL;
CREATE INDEX IF NOT EXISTS contracts_entity_idx      ON contracts(entity);

-- ---------------------------------------------------------------------
-- 4. DOCUMENT TEMPLATES + EMPLOYEE DOCUMENTS
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS document_templates (
  id                          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_type               TEXT NOT NULL CHECK (document_type IN
                                ('nda_crca','non_compete','ip_assignment','code_of_conduct',
                                 'handbook_ack','data_protection','hipaa_baa','tsr_compliance',
                                 'fdcpa_compliance','udaap_compliance','dnc_compliance',
                                 'independent_contractor_ack','acceptable_use',
                                 'patient_data_confidentiality','custom')),
  name                        TEXT NOT NULL,
  description                 TEXT,
  applies_to_entities         TEXT[],
  applies_to_divisions        TEXT[],
  applies_to_employment_types TEXT[],
  template_file_url           TEXT,
  is_required                 BOOLEAN NOT NULL DEFAULT true,
  expiry_months               INT,
  version                     INT NOT NULL DEFAULT 1,
  created_at                  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS document_templates_type_idx ON document_templates(document_type);

CREATE TABLE IF NOT EXISTS employee_documents (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id       UUID NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  template_id       UUID REFERENCES document_templates(id),
  document_type     TEXT NOT NULL,
  document_name     TEXT NOT NULL,
  version           INT NOT NULL DEFAULT 1,
  sent_date         TIMESTAMPTZ,
  viewed_date       TIMESTAMPTZ,
  signed_date       TIMESTAMPTZ,
  expiry_date       DATE,
  status            TEXT NOT NULL DEFAULT 'not_sent' CHECK (status IN
                      ('not_sent','sent','viewed','signed','expired','revoked')),
  signed_file_url   TEXT,
  notes             TEXT,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS employee_documents_employee_id_idx ON employee_documents(employee_id);
CREATE INDEX IF NOT EXISTS employee_documents_status_idx      ON employee_documents(status);
CREATE INDEX IF NOT EXISTS employee_documents_template_id_idx ON employee_documents(template_id);

-- ---------------------------------------------------------------------
-- 5. ISSUES + ISSUE NOTES
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS issues (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  issue_type            TEXT NOT NULL CHECK (issue_type IN
                          ('disciplinary','grievance','complaint','safety','performance',
                           'policy_violation','attendance','compliance_violation')),
  subject               TEXT NOT NULL,
  description           TEXT,
  reported_date         TIMESTAMPTZ NOT NULL DEFAULT now(),
  reported_by           UUID REFERENCES employees(id),
  employee_id           UUID REFERENCES employees(id),
  entity                TEXT,
  assigned_to           UUID REFERENCES employees(id),
  priority              TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low','medium','high','critical')),
  status                TEXT NOT NULL DEFAULT 'open' CHECK (status IN
                          ('open','investigating','action_taken','resolved','escalated','closed')),
  confidentiality_level TEXT NOT NULL DEFAULT 'standard' CHECK (confidentiality_level IN
                          ('standard','confidential','restricted')),
  resolution            TEXT,
  resolution_type       TEXT CHECK (resolution_type IS NULL OR resolution_type IN
                          ('verbal_warning','written_warning','suspension','termination',
                           'no_action','mediation','training_required')),
  resolved_date         TIMESTAMPTZ,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS issues_employee_id_idx ON issues(employee_id);
CREATE INDEX IF NOT EXISTS issues_assigned_to_idx ON issues(assigned_to);
CREATE INDEX IF NOT EXISTS issues_status_idx      ON issues(status);
CREATE INDEX IF NOT EXISTS issues_priority_idx    ON issues(priority);

CREATE TABLE IF NOT EXISTS issue_notes (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  issue_id              UUID NOT NULL REFERENCES issues(id) ON DELETE CASCADE,
  author_id             UUID REFERENCES employees(id),
  note                  TEXT NOT NULL,
  visible_to_employee   BOOLEAN NOT NULL DEFAULT false,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS issue_notes_issue_id_idx ON issue_notes(issue_id);

-- ---------------------------------------------------------------------
-- 6. CLEARANCE (offboarding)
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS clearance_templates (
  id                         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category                   TEXT NOT NULL CHECK (category IN ('it','finance','hr','department','compliance')),
  item_name                  TEXT NOT NULL,
  item_name_ar               TEXT,
  applies_to_entities        TEXT[],
  is_required                BOOLEAN NOT NULL DEFAULT true,
  default_responsible_role   TEXT,
  sort_order                 INT NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS clearance_templates_category_idx ON clearance_templates(category);

CREATE TABLE IF NOT EXISTS clearances (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id         UUID NOT NULL UNIQUE REFERENCES employees(id),
  initiated_date      TIMESTAMPTZ NOT NULL DEFAULT now(),
  initiated_by        UUID REFERENCES employees(id),
  last_working_date   DATE,
  completed_date      TIMESTAMPTZ,
  status              TEXT NOT NULL DEFAULT 'in_progress' CHECK (status IN
                        ('in_progress','completed','cancelled')),
  certificate_url     TEXT,
  notes               TEXT,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS clearances_employee_id_idx ON clearances(employee_id);
CREATE INDEX IF NOT EXISTS clearances_status_idx      ON clearances(status);

CREATE TABLE IF NOT EXISTS clearance_items (
  id                          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  clearance_id                UUID NOT NULL REFERENCES clearances(id) ON DELETE CASCADE,
  template_id                 UUID REFERENCES clearance_templates(id),
  category                    TEXT NOT NULL,
  item_name                   TEXT NOT NULL,
  responsible_employee_id     UUID REFERENCES employees(id),
  status                      TEXT NOT NULL DEFAULT 'pending' CHECK (status IN
                                ('pending','completed','waived','not_applicable')),
  completion_date             TIMESTAMPTZ,
  notes                       TEXT,
  sort_order                  INT NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS clearance_items_clearance_id_idx  ON clearance_items(clearance_id);
CREATE INDEX IF NOT EXISTS clearance_items_responsible_idx   ON clearance_items(responsible_employee_id);
CREATE INDEX IF NOT EXISTS clearance_items_status_idx        ON clearance_items(status);

-- ---------------------------------------------------------------------
-- 7. ONBOARDING
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS onboarding_templates (
  id                          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category                    TEXT NOT NULL CHECK (category IN ('it','finance','hr','department','compliance')),
  item_name                   TEXT NOT NULL,
  item_name_ar                TEXT,
  applies_to_entities         TEXT[],
  applies_to_divisions        TEXT[],
  is_required                 BOOLEAN NOT NULL DEFAULT true,
  default_responsible_role    TEXT,
  sort_order                  INT NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS onboarding_templates_category_idx ON onboarding_templates(category);

CREATE TABLE IF NOT EXISTS onboardings (
  id                          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id                 UUID NOT NULL UNIQUE REFERENCES employees(id),
  start_date                  DATE NOT NULL DEFAULT CURRENT_DATE,
  target_completion_date      DATE,
  completed_date              TIMESTAMPTZ,
  status                      TEXT NOT NULL DEFAULT 'in_progress' CHECK (status IN
                                ('in_progress','completed','cancelled')),
  created_at                  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS onboardings_employee_id_idx ON onboardings(employee_id);

CREATE TABLE IF NOT EXISTS onboarding_items (
  id                          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  onboarding_id               UUID NOT NULL REFERENCES onboardings(id) ON DELETE CASCADE,
  template_id                 UUID REFERENCES onboarding_templates(id),
  category                    TEXT NOT NULL,
  item_name                   TEXT NOT NULL,
  responsible_employee_id     UUID REFERENCES employees(id),
  status                      TEXT NOT NULL DEFAULT 'pending' CHECK (status IN
                                ('pending','completed','waived','not_applicable')),
  completion_date             TIMESTAMPTZ,
  notes                       TEXT,
  sort_order                  INT NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS onboarding_items_onboarding_id_idx ON onboarding_items(onboarding_id);
CREATE INDEX IF NOT EXISTS onboarding_items_responsible_idx   ON onboarding_items(responsible_employee_id);

-- ---------------------------------------------------------------------
-- 8. NOTIFICATIONS (existing public.notifications may already exist)
-- ---------------------------------------------------------------------

-- The original schema has a `notifications` table. Add columns the new
-- system needs without touching existing data.
ALTER TABLE notifications
  ADD COLUMN IF NOT EXISTS recipient_id  UUID REFERENCES employees(id),
  ADD COLUMN IF NOT EXISTS type          TEXT,
  ADD COLUMN IF NOT EXISTS title         TEXT,
  ADD COLUMN IF NOT EXISTS message       TEXT,
  ADD COLUMN IF NOT EXISTS link          TEXT,
  ADD COLUMN IF NOT EXISTS is_read       BOOLEAN NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS notifications_recipient_id_idx ON notifications(recipient_id);
CREATE INDEX IF NOT EXISTS notifications_is_read_idx      ON notifications(is_read);

-- ---------------------------------------------------------------------
-- 9. AUDIT LOGS (existing audit_log -> add a `logs` view-style table)
-- The existing schema has `audit_log` (singular). Create a new
-- `audit_logs` (plural) per spec for the HR module's structured events.
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS audit_logs (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id    UUID REFERENCES employees(id),
  action      TEXT NOT NULL CHECK (action IN
                ('create','update','delete','status_change','sign','upload','download')),
  table_name  TEXT NOT NULL,
  record_id   UUID,
  old_values  JSONB,
  new_values  JSONB,
  ip_address  TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS audit_logs_actor_idx      ON audit_logs(actor_id);
CREATE INDEX IF NOT EXISTS audit_logs_table_idx      ON audit_logs(table_name);
CREATE INDEX IF NOT EXISTS audit_logs_created_at_idx ON audit_logs(created_at DESC);

-- ---------------------------------------------------------------------
-- 10. updated_at TRIGGERS (touch updated_at on UPDATE)
-- ---------------------------------------------------------------------

CREATE OR REPLACE FUNCTION touch_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DO $$
DECLARE t TEXT;
BEGIN
  FOR t IN VALUES
    ('contracts'), ('employee_documents'), ('issues'), ('clearances'), ('onboardings')
  LOOP
    EXECUTE format(
      'DROP TRIGGER IF EXISTS trg_touch_updated_at ON %I; '
      'CREATE TRIGGER trg_touch_updated_at BEFORE UPDATE ON %I '
      'FOR EACH ROW EXECUTE FUNCTION touch_updated_at();',
      t, t);
  END LOOP;
END $$;

-- ---------------------------------------------------------------------
-- 11. AUTO-CREATE ONBOARDING + DOCUMENTS WHEN NEW EMPLOYEE INSERTED
-- ---------------------------------------------------------------------

CREATE OR REPLACE FUNCTION fn_employee_after_insert()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE
  v_onboarding_id UUID;
BEGIN
  -- Trigger 1: Auto-create onboarding row + items if status = 'onboarding'
  IF NEW.status = 'onboarding' THEN
    INSERT INTO onboardings (employee_id, start_date, target_completion_date)
    VALUES (NEW.id, COALESCE(NEW.hire_date, CURRENT_DATE),
            COALESCE(NEW.hire_date, CURRENT_DATE) + INTERVAL '14 days')
    RETURNING id INTO v_onboarding_id;

    INSERT INTO onboarding_items
      (onboarding_id, template_id, category, item_name, sort_order)
    SELECT v_onboarding_id, t.id, t.category, t.item_name, t.sort_order
    FROM onboarding_templates t
    WHERE (t.applies_to_entities IS NULL OR t.applies_to_entities @> ARRAY[NEW.entity])
      AND (t.applies_to_divisions IS NULL OR
           (NEW.division IS NOT NULL AND t.applies_to_divisions @> ARRAY[NEW.division]));
  END IF;

  -- Trigger 3: Auto-generate required documents
  INSERT INTO employee_documents
    (employee_id, template_id, document_type, document_name, status)
  SELECT NEW.id, t.id, t.document_type, t.name, 'not_sent'
  FROM document_templates t
  WHERE t.is_required
    AND (t.applies_to_entities IS NULL OR t.applies_to_entities @> ARRAY[NEW.entity])
    AND (t.applies_to_employment_types IS NULL
         OR t.applies_to_employment_types @> ARRAY[NEW.employment_type]);

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_employee_after_insert ON employees;
CREATE TRIGGER trg_employee_after_insert
  AFTER INSERT ON employees
  FOR EACH ROW EXECUTE FUNCTION fn_employee_after_insert();

-- ---------------------------------------------------------------------
-- 12. AUTO-CREATE CLEARANCE WHEN STATUS -> resigned/terminated
-- ---------------------------------------------------------------------

CREATE OR REPLACE FUNCTION fn_employee_after_status_change()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE
  v_clearance_id UUID;
BEGIN
  IF NEW.status IN ('resigned','terminated')
     AND (OLD.status IS DISTINCT FROM NEW.status)
     AND NOT EXISTS (SELECT 1 FROM clearances WHERE employee_id = NEW.id) THEN

    INSERT INTO clearances (employee_id, initiated_date, last_working_date, status)
    VALUES (NEW.id, now(), CURRENT_DATE, 'in_progress')
    RETURNING id INTO v_clearance_id;

    INSERT INTO clearance_items
      (clearance_id, template_id, category, item_name, sort_order)
    SELECT v_clearance_id, t.id, t.category, t.item_name, t.sort_order
    FROM clearance_templates t
    WHERE (t.applies_to_entities IS NULL OR t.applies_to_entities @> ARRAY[NEW.entity]);
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_employee_after_status_change ON employees;
CREATE TRIGGER trg_employee_after_status_change
  AFTER UPDATE OF status ON employees
  FOR EACH ROW EXECUTE FUNCTION fn_employee_after_status_change();

-- ---------------------------------------------------------------------
-- 13. COMPLIANCE-VIOLATION AUTO-FLAG
-- ---------------------------------------------------------------------

CREATE OR REPLACE FUNCTION fn_issues_compliance_autoflag()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.issue_type = 'compliance_violation'
     AND NEW.entity IN ('zlend','bsds','juva') THEN
    NEW.priority := 'critical';
    NEW.confidentiality_level := 'restricted';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_issues_compliance_autoflag ON issues;
CREATE TRIGGER trg_issues_compliance_autoflag
  BEFORE INSERT ON issues
  FOR EACH ROW EXECUTE FUNCTION fn_issues_compliance_autoflag();

-- ---------------------------------------------------------------------
-- 14. AUDIT LOG TRIGGER (generic, attached to sensitive HR tables)
-- ---------------------------------------------------------------------

CREATE OR REPLACE FUNCTION fn_audit_row_change()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE
  v_action TEXT;
  v_record_id UUID;
  v_old JSONB;
  v_new JSONB;
BEGIN
  IF TG_OP = 'INSERT' THEN
    v_action := 'create'; v_old := NULL; v_new := to_jsonb(NEW);
    v_record_id := (NEW).id;
  ELSIF TG_OP = 'UPDATE' THEN
    v_action := CASE WHEN (OLD).status IS DISTINCT FROM (NEW).status
                     THEN 'status_change' ELSE 'update' END;
    v_old := to_jsonb(OLD); v_new := to_jsonb(NEW);
    v_record_id := (NEW).id;
  ELSE
    v_action := 'delete'; v_old := to_jsonb(OLD); v_new := NULL;
    v_record_id := (OLD).id;
  END IF;

  INSERT INTO audit_logs (actor_id, action, table_name, record_id, old_values, new_values)
  VALUES (get_my_employee_id(), v_action, TG_TABLE_NAME, v_record_id, v_old, v_new);

  RETURN COALESCE(NEW, OLD);
END;
$$;

DO $$
DECLARE t TEXT;
BEGIN
  FOR t IN VALUES
    ('employees'), ('contracts'), ('employee_documents'),
    ('issues'), ('clearances'), ('clearance_items'),
    ('onboardings'), ('onboarding_items')
  LOOP
    EXECUTE format(
      'DROP TRIGGER IF EXISTS trg_audit ON %I; '
      'CREATE TRIGGER trg_audit AFTER INSERT OR UPDATE OR DELETE ON %I '
      'FOR EACH ROW EXECUTE FUNCTION fn_audit_row_change();', t, t);
  END LOOP;
END $$;

-- ---------------------------------------------------------------------
-- 15. ROW-LEVEL SECURITY
-- Existing schema.sql already enables RLS on employees, notifications,
-- audit_log etc. Enable it on every NEW table here, then attach the
-- role-based policies the spec requires.
-- ---------------------------------------------------------------------

ALTER TABLE contracts            ENABLE ROW LEVEL SECURITY;
ALTER TABLE document_templates   ENABLE ROW LEVEL SECURITY;
ALTER TABLE employee_documents   ENABLE ROW LEVEL SECURITY;
ALTER TABLE issues               ENABLE ROW LEVEL SECURITY;
ALTER TABLE issue_notes          ENABLE ROW LEVEL SECURITY;
ALTER TABLE clearance_templates  ENABLE ROW LEVEL SECURITY;
ALTER TABLE clearances           ENABLE ROW LEVEL SECURITY;
ALTER TABLE clearance_items      ENABLE ROW LEVEL SECURITY;
ALTER TABLE onboarding_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE onboardings          ENABLE ROW LEVEL SECURITY;
ALTER TABLE onboarding_items     ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs           ENABLE ROW LEVEL SECURITY;

-- Helper for "drop and recreate" idempotent policies.
-- Using DO blocks because Postgres has no CREATE OR REPLACE POLICY.

-- ---- employees: replace existing select with role-aware version ----
DROP POLICY IF EXISTS "employees_role_select"  ON employees;
CREATE POLICY "employees_role_select" ON employees FOR SELECT USING (
  CASE get_my_role()
    WHEN 'admin'   THEN true
    WHEN 'manager' THEN id = get_my_employee_id() OR manager_id = get_my_employee_id()
    ELSE id = get_my_employee_id()
  END
);

DROP POLICY IF EXISTS "employees_admin_all" ON employees;
CREATE POLICY "employees_admin_all" ON employees FOR ALL
  USING (get_my_role() = 'admin')
  WITH CHECK (get_my_role() = 'admin');

-- ---- contracts ----
DROP POLICY IF EXISTS "contracts_select" ON contracts;
CREATE POLICY "contracts_select" ON contracts FOR SELECT USING (
  CASE get_my_role()
    WHEN 'admin'   THEN true
    WHEN 'manager' THEN employee_id IN (SELECT id FROM employees WHERE manager_id = get_my_employee_id())
                       OR employee_id = get_my_employee_id()
    ELSE employee_id = get_my_employee_id()
  END
);

DROP POLICY IF EXISTS "contracts_admin_write" ON contracts;
CREATE POLICY "contracts_admin_write" ON contracts FOR ALL
  USING (get_my_role() = 'admin')
  WITH CHECK (get_my_role() = 'admin');

-- ---- document_templates: admin only ----
DROP POLICY IF EXISTS "document_templates_admin" ON document_templates;
CREATE POLICY "document_templates_admin" ON document_templates FOR ALL
  USING (get_my_role() = 'admin')
  WITH CHECK (get_my_role() = 'admin');

DROP POLICY IF EXISTS "document_templates_authenticated_read" ON document_templates;
CREATE POLICY "document_templates_authenticated_read" ON document_templates FOR SELECT
  USING (auth.uid() IS NOT NULL);

-- ---- employee_documents ----
DROP POLICY IF EXISTS "employee_documents_select" ON employee_documents;
CREATE POLICY "employee_documents_select" ON employee_documents FOR SELECT USING (
  CASE get_my_role()
    WHEN 'admin'   THEN true
    WHEN 'manager' THEN employee_id IN (SELECT id FROM employees WHERE manager_id = get_my_employee_id())
                       OR employee_id = get_my_employee_id()
    ELSE employee_id = get_my_employee_id()
  END
);

DROP POLICY IF EXISTS "employee_documents_admin_write" ON employee_documents;
CREATE POLICY "employee_documents_admin_write" ON employee_documents FOR ALL
  USING (get_my_role() = 'admin')
  WITH CHECK (get_my_role() = 'admin');

-- ---- issues: respect confidentiality ----
DROP POLICY IF EXISTS "issues_select" ON issues;
CREATE POLICY "issues_select" ON issues FOR SELECT USING (
  CASE get_my_role()
    WHEN 'admin'   THEN true
    WHEN 'manager' THEN
      confidentiality_level = 'standard' AND (
        employee_id IN (SELECT id FROM employees WHERE manager_id = get_my_employee_id())
        OR reported_by = get_my_employee_id()
        OR assigned_to = get_my_employee_id()
      )
    ELSE
      confidentiality_level = 'standard' AND reported_by = get_my_employee_id()
  END
);

DROP POLICY IF EXISTS "issues_insert_any_authenticated" ON issues;
CREATE POLICY "issues_insert_any_authenticated" ON issues FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "issues_admin_update" ON issues;
CREATE POLICY "issues_admin_update" ON issues FOR UPDATE
  USING (get_my_role() IN ('admin','manager'))
  WITH CHECK (get_my_role() IN ('admin','manager'));

DROP POLICY IF EXISTS "issues_admin_delete" ON issues;
CREATE POLICY "issues_admin_delete" ON issues FOR DELETE
  USING (get_my_role() = 'admin');

-- ---- issue_notes ----
DROP POLICY IF EXISTS "issue_notes_select" ON issue_notes;
CREATE POLICY "issue_notes_select" ON issue_notes FOR SELECT USING (
  CASE get_my_role()
    WHEN 'admin' THEN true
    ELSE
      issue_id IN (SELECT id FROM issues WHERE
        (get_my_role() = 'manager' AND confidentiality_level = 'standard'
          AND (employee_id IN (SELECT id FROM employees WHERE manager_id = get_my_employee_id())
               OR reported_by = get_my_employee_id()
               OR assigned_to = get_my_employee_id()))
        OR (reported_by = get_my_employee_id() AND confidentiality_level = 'standard')
      )
      AND (visible_to_employee = true OR get_my_role() IN ('admin','manager'))
  END
);

DROP POLICY IF EXISTS "issue_notes_admin_write" ON issue_notes;
CREATE POLICY "issue_notes_admin_write" ON issue_notes FOR ALL
  USING (get_my_role() IN ('admin','manager'))
  WITH CHECK (get_my_role() IN ('admin','manager'));

-- ---- clearances + clearance_items + clearance_templates: admin-only ----
DROP POLICY IF EXISTS "clearances_admin" ON clearances;
CREATE POLICY "clearances_admin" ON clearances FOR ALL
  USING (get_my_role() = 'admin') WITH CHECK (get_my_role() = 'admin');

DROP POLICY IF EXISTS "clearance_items_admin_or_responsible" ON clearance_items;
CREATE POLICY "clearance_items_admin_or_responsible" ON clearance_items FOR SELECT USING (
  get_my_role() = 'admin' OR responsible_employee_id = get_my_employee_id()
);

DROP POLICY IF EXISTS "clearance_items_admin_write" ON clearance_items;
CREATE POLICY "clearance_items_admin_write" ON clearance_items FOR ALL
  USING (get_my_role() = 'admin') WITH CHECK (get_my_role() = 'admin');

DROP POLICY IF EXISTS "clearance_templates_admin" ON clearance_templates;
CREATE POLICY "clearance_templates_admin" ON clearance_templates FOR ALL
  USING (get_my_role() = 'admin') WITH CHECK (get_my_role() = 'admin');

DROP POLICY IF EXISTS "clearance_templates_read" ON clearance_templates;
CREATE POLICY "clearance_templates_read" ON clearance_templates FOR SELECT
  USING (auth.uid() IS NOT NULL);

-- ---- onboardings + onboarding_items + onboarding_templates ----
DROP POLICY IF EXISTS "onboardings_select" ON onboardings;
CREATE POLICY "onboardings_select" ON onboardings FOR SELECT USING (
  get_my_role() = 'admin' OR employee_id = get_my_employee_id()
);

DROP POLICY IF EXISTS "onboardings_admin_write" ON onboardings;
CREATE POLICY "onboardings_admin_write" ON onboardings FOR ALL
  USING (get_my_role() = 'admin') WITH CHECK (get_my_role() = 'admin');

DROP POLICY IF EXISTS "onboarding_items_select" ON onboarding_items;
CREATE POLICY "onboarding_items_select" ON onboarding_items FOR SELECT USING (
  get_my_role() = 'admin'
  OR responsible_employee_id = get_my_employee_id()
  OR onboarding_id IN (SELECT id FROM onboardings WHERE employee_id = get_my_employee_id())
);

DROP POLICY IF EXISTS "onboarding_items_admin_write" ON onboarding_items;
CREATE POLICY "onboarding_items_admin_write" ON onboarding_items FOR ALL
  USING (get_my_role() = 'admin') WITH CHECK (get_my_role() = 'admin');

DROP POLICY IF EXISTS "onboarding_templates_admin" ON onboarding_templates;
CREATE POLICY "onboarding_templates_admin" ON onboarding_templates FOR ALL
  USING (get_my_role() = 'admin') WITH CHECK (get_my_role() = 'admin');

DROP POLICY IF EXISTS "onboarding_templates_read" ON onboarding_templates;
CREATE POLICY "onboarding_templates_read" ON onboarding_templates FOR SELECT
  USING (auth.uid() IS NOT NULL);

-- ---- audit_logs: admin read-only ----
DROP POLICY IF EXISTS "audit_logs_admin_read" ON audit_logs;
CREATE POLICY "audit_logs_admin_read" ON audit_logs FOR SELECT
  USING (get_my_role() = 'admin');

-- (No INSERT policy — triggers run as table-owner and bypass RLS.)

COMMIT;

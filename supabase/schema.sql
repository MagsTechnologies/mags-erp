-- =============================================================================
-- MAGS Employee Portal - Supabase PostgreSQL Schema
-- =============================================================================
-- Run this file in Supabase SQL Editor to initialize the full database.
-- Currency: JOD (Jordanian Dinar)
-- Auth: Supabase Auth (auth.users)
-- All tables use UUID PKs, RLS enabled, created_at/updated_at timestamps.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 0. EXTENSIONS
-- ---------------------------------------------------------------------------
CREATE EXTENSION IF NOT EXISTS "pgcrypto";   -- gen_random_uuid()
CREATE EXTENSION IF NOT EXISTS "moddatetime"; -- auto-update updated_at

-- ---------------------------------------------------------------------------
-- 1. ENUM TYPES
-- ---------------------------------------------------------------------------
DO $$ BEGIN
  CREATE TYPE employment_status  AS ENUM ('active','on_leave','terminated','probation');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE leave_type         AS ENUM ('annual','sick','unpaid','maternity','paternity','bereavement','other');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE leave_status       AS ENUM ('pending','approved','rejected','cancelled');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE timesheet_status   AS ENUM ('draft','submitted','approved','rejected');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE project_status     AS ENUM ('active','on_hold','completed','archived');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE invoice_status     AS ENUM ('draft','sent','paid','overdue','cancelled','partially_paid');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE expense_status     AS ENUM ('pending','approved','rejected','reimbursed');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE payroll_status     AS ENUM ('draft','processing','completed','failed');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE crm_contact_type   AS ENUM ('lead','prospect','client','partner','vendor');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE crm_activity_type  AS ENUM ('call','email','meeting','note','task','follow_up');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE file_type          AS ENUM ('file','folder');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE announcement_priority AS ENUM ('low','normal','high','urgent');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE audit_action       AS ENUM ('create','update','delete','login','logout','export','import');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ---------------------------------------------------------------------------
-- 2. HELPER: updated_at trigger function
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ---------------------------------------------------------------------------
-- 3. ADMIN MODULE
-- ---------------------------------------------------------------------------

-- 3a. Roles -------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS roles (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name        TEXT NOT NULL UNIQUE,
  description TEXT,
  is_system   BOOLEAN NOT NULL DEFAULT FALSE,  -- system roles cannot be deleted
  permissions JSONB NOT NULL DEFAULT '[]'::JSONB,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER roles_updated_at BEFORE UPDATE ON roles
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 3b. Permissions catalogue ---------------------------------------------------
CREATE TABLE IF NOT EXISTS permissions (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code        TEXT NOT NULL UNIQUE,        -- e.g. 'hr.employees.read'
  module      TEXT NOT NULL,               -- e.g. 'hr'
  description TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3c. Role-Permission join ----------------------------------------------------
CREATE TABLE IF NOT EXISTS role_permissions (
  role_id       UUID NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
  permission_id UUID NOT NULL REFERENCES permissions(id) ON DELETE CASCADE,
  PRIMARY KEY (role_id, permission_id)
);

-- 3d. Profiles (extends auth.users) -------------------------------------------
CREATE TABLE IF NOT EXISTS profiles (
  id          UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email       TEXT NOT NULL,
  full_name   TEXT NOT NULL,
  avatar_url  TEXT,
  role_id     UUID REFERENCES roles(id) ON DELETE SET NULL,
  is_admin    BOOLEAN NOT NULL DEFAULT FALSE,
  is_active   BOOLEAN NOT NULL DEFAULT TRUE,
  preferences JSONB NOT NULL DEFAULT '{}'::JSONB,
  last_login  TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_profiles_email   ON profiles(email);
CREATE INDEX idx_profiles_role_id ON profiles(role_id);

CREATE TRIGGER profiles_updated_at BEFORE UPDATE ON profiles
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 3e. Audit log ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS audit_log (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  action      audit_action NOT NULL,
  table_name  TEXT,
  record_id   UUID,
  old_data    JSONB,
  new_data    JSONB,
  ip_address  INET,
  user_agent  TEXT,
  metadata    JSONB DEFAULT '{}'::JSONB,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_audit_log_user_id    ON audit_log(user_id);
CREATE INDEX idx_audit_log_table_name ON audit_log(table_name);
CREATE INDEX idx_audit_log_created_at ON audit_log(created_at DESC);
CREATE INDEX idx_audit_log_action     ON audit_log(action);

-- ---------------------------------------------------------------------------
-- 4. HR MODULE
-- ---------------------------------------------------------------------------

-- 4a. Departments -------------------------------------------------------------
CREATE TABLE IF NOT EXISTS departments (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name        TEXT NOT NULL UNIQUE,
  description TEXT,
  head_id     UUID,  -- FK added after employees table
  parent_id   UUID REFERENCES departments(id) ON DELETE SET NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_departments_parent_id ON departments(parent_id);

CREATE TRIGGER departments_updated_at BEFORE UPDATE ON departments
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 4b. Employees ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS employees (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID UNIQUE REFERENCES auth.users(id) ON DELETE SET NULL,
  employee_number TEXT UNIQUE,
  first_name      TEXT NOT NULL,
  last_name       TEXT NOT NULL,
  email           TEXT NOT NULL UNIQUE,
  phone           TEXT,
  date_of_birth   DATE,
  national_id     TEXT,
  gender          TEXT CHECK (gender IN ('male','female','other')),

  -- Job details
  job_title       TEXT NOT NULL,
  department_id   UUID REFERENCES departments(id) ON DELETE SET NULL,
  manager_id      UUID REFERENCES employees(id) ON DELETE SET NULL,
  hire_date       DATE NOT NULL DEFAULT CURRENT_DATE,
  termination_date DATE,
  status          employment_status NOT NULL DEFAULT 'active',

  -- Compensation (JOD)
  salary          NUMERIC(12,3) NOT NULL DEFAULT 0,    -- JOD uses 3 decimal places
  currency        TEXT NOT NULL DEFAULT 'JOD',

  -- Address
  address_line1   TEXT,
  address_line2   TEXT,
  city            TEXT,
  country         TEXT DEFAULT 'Jordan',

  -- Emergency contact
  emergency_contact_name  TEXT,
  emergency_contact_phone TEXT,

  -- Flexible fields
  metadata        JSONB DEFAULT '{}'::JSONB,

  avatar_url      TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_employees_department_id ON employees(department_id);
CREATE INDEX idx_employees_manager_id    ON employees(manager_id);
CREATE INDEX idx_employees_status        ON employees(status);
CREATE INDEX idx_employees_email         ON employees(email);

CREATE TRIGGER employees_updated_at BEFORE UPDATE ON employees
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Add FK from departments.head_id -> employees
ALTER TABLE departments
  ADD CONSTRAINT fk_departments_head
  FOREIGN KEY (head_id) REFERENCES employees(id) ON DELETE SET NULL;

-- 4c. Leave balances ----------------------------------------------------------
CREATE TABLE IF NOT EXISTS leave_balances (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id   UUID NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  leave_type    leave_type NOT NULL,
  year          INT NOT NULL DEFAULT EXTRACT(YEAR FROM NOW()),
  total_days    NUMERIC(5,1) NOT NULL DEFAULT 0,
  used_days     NUMERIC(5,1) NOT NULL DEFAULT 0,
  pending_days  NUMERIC(5,1) NOT NULL DEFAULT 0,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(employee_id, leave_type, year)
);

CREATE INDEX idx_leave_balances_employee ON leave_balances(employee_id);

CREATE TRIGGER leave_balances_updated_at BEFORE UPDATE ON leave_balances
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 4d. Leave requests ----------------------------------------------------------
CREATE TABLE IF NOT EXISTS leave_requests (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id   UUID NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  leave_type    leave_type NOT NULL,
  start_date    DATE NOT NULL,
  end_date      DATE NOT NULL,
  total_days    NUMERIC(5,1) NOT NULL,
  reason        TEXT,
  status        leave_status NOT NULL DEFAULT 'pending',
  reviewed_by   UUID REFERENCES employees(id) ON DELETE SET NULL,
  reviewed_at   TIMESTAMPTZ,
  review_notes  TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_leave_dates CHECK (end_date >= start_date)
);

CREATE INDEX idx_leave_requests_employee ON leave_requests(employee_id);
CREATE INDEX idx_leave_requests_status   ON leave_requests(status);
CREATE INDEX idx_leave_requests_dates    ON leave_requests(start_date, end_date);

CREATE TRIGGER leave_requests_updated_at BEFORE UPDATE ON leave_requests
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 4e. Timesheets --------------------------------------------------------------
CREATE TABLE IF NOT EXISTS timesheets (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id   UUID NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  week_start    DATE NOT NULL,               -- Monday of that week
  status        timesheet_status NOT NULL DEFAULT 'draft',
  total_hours   NUMERIC(6,2) NOT NULL DEFAULT 0,
  submitted_at  TIMESTAMPTZ,
  approved_by   UUID REFERENCES employees(id) ON DELETE SET NULL,
  approved_at   TIMESTAMPTZ,
  notes         TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_timesheets_employee  ON timesheets(employee_id);
CREATE INDEX idx_timesheets_week      ON timesheets(week_start);
CREATE INDEX idx_timesheets_status    ON timesheets(status);

CREATE TRIGGER timesheets_updated_at BEFORE UPDATE ON timesheets
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 4f. Timesheet entries (daily breakdown) -------------------------------------
CREATE TABLE IF NOT EXISTS timesheet_entries (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  timesheet_id  UUID NOT NULL REFERENCES timesheets(id) ON DELETE CASCADE,
  project_id    UUID,  -- FK added after projects table
  entry_date    DATE NOT NULL,
  hours         NUMERIC(4,2) NOT NULL DEFAULT 0 CHECK (hours >= 0 AND hours <= 24),
  description   TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_timesheet_entries_timesheet ON timesheet_entries(timesheet_id);
CREATE INDEX idx_timesheet_entries_date      ON timesheet_entries(entry_date);

CREATE TRIGGER timesheet_entries_updated_at BEFORE UPDATE ON timesheet_entries
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ---------------------------------------------------------------------------
-- 5. PROJECTS MODULE (Kanban)
-- ---------------------------------------------------------------------------

-- 5a. Projects ----------------------------------------------------------------
CREATE TABLE IF NOT EXISTS projects (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name            TEXT NOT NULL,
  code            TEXT NOT NULL UNIQUE,       -- short code like 'MAGS', 'ZLEND'
  description     TEXT,
  status          project_status NOT NULL DEFAULT 'active',
  owner_id        UUID REFERENCES employees(id) ON DELETE SET NULL,
  start_date      DATE,
  target_end_date DATE,
  actual_end_date DATE,
  budget          NUMERIC(14,3) DEFAULT 0,   -- JOD
  currency        TEXT NOT NULL DEFAULT 'JOD',
  color           TEXT DEFAULT '#4F46E5',     -- hex for UI
  metadata        JSONB DEFAULT '{}'::JSONB,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_projects_status   ON projects(status);
CREATE INDEX idx_projects_owner_id ON projects(owner_id);

CREATE TRIGGER projects_updated_at BEFORE UPDATE ON projects
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Add FK from timesheet_entries.project_id -> projects
ALTER TABLE timesheet_entries
  ADD CONSTRAINT fk_timesheet_entries_project
  FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE SET NULL;

-- 5b. Project members ---------------------------------------------------------
CREATE TABLE IF NOT EXISTS project_members (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id  UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  employee_id UUID NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  role        TEXT NOT NULL DEFAULT 'member',  -- 'owner','manager','member','viewer'
  joined_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(project_id, employee_id)
);

CREATE INDEX idx_project_members_project  ON project_members(project_id);
CREATE INDEX idx_project_members_employee ON project_members(employee_id);

-- 5c. Kanban columns ----------------------------------------------------------
CREATE TABLE IF NOT EXISTS kanban_columns (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id  UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  name        TEXT NOT NULL,
  position    INT NOT NULL DEFAULT 0,
  color       TEXT,
  wip_limit   INT,   -- work-in-progress limit
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_kanban_columns_project ON kanban_columns(project_id);

CREATE TRIGGER kanban_columns_updated_at BEFORE UPDATE ON kanban_columns
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 5d. Kanban cards ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS kanban_cards (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  column_id    UUID NOT NULL REFERENCES kanban_columns(id) ON DELETE CASCADE,
  project_id   UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  title        TEXT NOT NULL,
  description  TEXT,
  position     INT NOT NULL DEFAULT 0,
  priority     TEXT CHECK (priority IN ('low','medium','high','urgent')) DEFAULT 'medium',
  assignee_id  UUID REFERENCES employees(id) ON DELETE SET NULL,
  due_date     DATE,
  labels       JSONB DEFAULT '[]'::JSONB,        -- e.g. ["bug","frontend"]
  checklist    JSONB DEFAULT '[]'::JSONB,        -- [{text, checked}]
  attachments  JSONB DEFAULT '[]'::JSONB,
  estimated_hours NUMERIC(6,2),
  actual_hours    NUMERIC(6,2),
  metadata     JSONB DEFAULT '{}'::JSONB,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_kanban_cards_column    ON kanban_cards(column_id);
CREATE INDEX idx_kanban_cards_project   ON kanban_cards(project_id);
CREATE INDEX idx_kanban_cards_assignee  ON kanban_cards(assignee_id);
CREATE INDEX idx_kanban_cards_priority  ON kanban_cards(priority);

CREATE TRIGGER kanban_cards_updated_at BEFORE UPDATE ON kanban_cards
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 5e. Card comments -----------------------------------------------------------
CREATE TABLE IF NOT EXISTS card_comments (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  card_id     UUID NOT NULL REFERENCES kanban_cards(id) ON DELETE CASCADE,
  author_id   UUID REFERENCES employees(id) ON DELETE SET NULL,
  body        TEXT NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_card_comments_card ON card_comments(card_id);

CREATE TRIGGER card_comments_updated_at BEFORE UPDATE ON card_comments
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 5f. Whiteboards (per project) -----------------------------------------------
CREATE TABLE IF NOT EXISTS whiteboards (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id  UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  name        TEXT NOT NULL DEFAULT 'Untitled Whiteboard',
  state       JSONB NOT NULL DEFAULT '{}'::JSONB,  -- full whiteboard state (nodes, edges, etc.)
  thumbnail   TEXT,
  created_by  UUID REFERENCES employees(id) ON DELETE SET NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_whiteboards_project ON whiteboards(project_id);

CREATE TRIGGER whiteboards_updated_at BEFORE UPDATE ON whiteboards
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ---------------------------------------------------------------------------
-- 6. CRM MODULE
-- ---------------------------------------------------------------------------

-- 6a. CRM contacts -----------------------------------------------------------
CREATE TABLE IF NOT EXISTS crm_contacts (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  first_name    TEXT NOT NULL,
  last_name     TEXT NOT NULL,
  email         TEXT,
  phone         TEXT,
  company       TEXT,
  job_title     TEXT,
  contact_type  crm_contact_type NOT NULL DEFAULT 'lead',
  source        TEXT,              -- e.g. 'referral','website','cold_call'
  owner_id      UUID REFERENCES employees(id) ON DELETE SET NULL,
  address       TEXT,
  city          TEXT,
  country       TEXT DEFAULT 'Jordan',
  tags          JSONB DEFAULT '[]'::JSONB,
  social_links  JSONB DEFAULT '{}'::JSONB,
  metadata      JSONB DEFAULT '{}'::JSONB,
  last_contacted_at TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_crm_contacts_type     ON crm_contacts(contact_type);
CREATE INDEX idx_crm_contacts_owner    ON crm_contacts(owner_id);
CREATE INDEX idx_crm_contacts_company  ON crm_contacts(company);
CREATE INDEX idx_crm_contacts_email    ON crm_contacts(email);

CREATE TRIGGER crm_contacts_updated_at BEFORE UPDATE ON crm_contacts
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 6b. CRM activities ----------------------------------------------------------
CREATE TABLE IF NOT EXISTS crm_activities (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  contact_id    UUID NOT NULL REFERENCES crm_contacts(id) ON DELETE CASCADE,
  activity_type crm_activity_type NOT NULL,
  subject       TEXT NOT NULL,
  description   TEXT,
  performed_by  UUID REFERENCES employees(id) ON DELETE SET NULL,
  scheduled_at  TIMESTAMPTZ,
  completed_at  TIMESTAMPTZ,
  is_completed  BOOLEAN NOT NULL DEFAULT FALSE,
  metadata      JSONB DEFAULT '{}'::JSONB,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_crm_activities_contact ON crm_activities(contact_id);
CREATE INDEX idx_crm_activities_type    ON crm_activities(activity_type);
CREATE INDEX idx_crm_activities_date    ON crm_activities(scheduled_at);

CREATE TRIGGER crm_activities_updated_at BEFORE UPDATE ON crm_activities
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 6c. CRM notes ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS crm_notes (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  contact_id  UUID NOT NULL REFERENCES crm_contacts(id) ON DELETE CASCADE,
  author_id   UUID REFERENCES employees(id) ON DELETE SET NULL,
  body        TEXT NOT NULL,
  is_pinned   BOOLEAN NOT NULL DEFAULT FALSE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_crm_notes_contact ON crm_notes(contact_id);

CREATE TRIGGER crm_notes_updated_at BEFORE UPDATE ON crm_notes
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 6d. CRM deals / pipeline ---------------------------------------------------
CREATE TABLE IF NOT EXISTS crm_deals (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  contact_id    UUID REFERENCES crm_contacts(id) ON DELETE SET NULL,
  title         TEXT NOT NULL,
  value         NUMERIC(14,3) DEFAULT 0,   -- JOD
  currency      TEXT NOT NULL DEFAULT 'JOD',
  stage         TEXT NOT NULL DEFAULT 'qualification',  -- qualification, proposal, negotiation, closed_won, closed_lost
  probability   INT CHECK (probability >= 0 AND probability <= 100) DEFAULT 50,
  owner_id      UUID REFERENCES employees(id) ON DELETE SET NULL,
  expected_close DATE,
  closed_at     TIMESTAMPTZ,
  metadata      JSONB DEFAULT '{}'::JSONB,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_crm_deals_contact ON crm_deals(contact_id);
CREATE INDEX idx_crm_deals_stage   ON crm_deals(stage);
CREATE INDEX idx_crm_deals_owner   ON crm_deals(owner_id);

CREATE TRIGGER crm_deals_updated_at BEFORE UPDATE ON crm_deals
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ---------------------------------------------------------------------------
-- 7. BILLING MODULE
-- ---------------------------------------------------------------------------

-- 7a. Clients -----------------------------------------------------------------
CREATE TABLE IF NOT EXISTS clients (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name          TEXT NOT NULL,
  email         TEXT,
  phone         TEXT,
  company       TEXT,
  tax_id        TEXT,
  billing_address TEXT,
  city          TEXT,
  country       TEXT DEFAULT 'Jordan',
  currency      TEXT NOT NULL DEFAULT 'JOD',
  payment_terms INT NOT NULL DEFAULT 30,     -- net days
  crm_contact_id UUID REFERENCES crm_contacts(id) ON DELETE SET NULL,
  notes         TEXT,
  is_active     BOOLEAN NOT NULL DEFAULT TRUE,
  metadata      JSONB DEFAULT '{}'::JSONB,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_clients_name  ON clients(name);
CREATE INDEX idx_clients_email ON clients(email);

CREATE TRIGGER clients_updated_at BEFORE UPDATE ON clients
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 7b. Invoices ----------------------------------------------------------------
CREATE TABLE IF NOT EXISTS invoices (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_number  TEXT NOT NULL UNIQUE,
  client_id       UUID NOT NULL REFERENCES clients(id) ON DELETE RESTRICT,
  project_id      UUID REFERENCES projects(id) ON DELETE SET NULL,
  status          invoice_status NOT NULL DEFAULT 'draft',
  issue_date      DATE NOT NULL DEFAULT CURRENT_DATE,
  due_date        DATE NOT NULL,
  subtotal        NUMERIC(14,3) NOT NULL DEFAULT 0,
  tax_rate        NUMERIC(5,2) NOT NULL DEFAULT 0,
  tax_amount      NUMERIC(14,3) NOT NULL DEFAULT 0,
  discount        NUMERIC(14,3) NOT NULL DEFAULT 0,
  total           NUMERIC(14,3) NOT NULL DEFAULT 0,
  amount_paid     NUMERIC(14,3) NOT NULL DEFAULT 0,
  currency        TEXT NOT NULL DEFAULT 'JOD',
  notes           TEXT,
  payment_method  TEXT,
  metadata        JSONB DEFAULT '{}'::JSONB,
  created_by      UUID REFERENCES employees(id) ON DELETE SET NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_invoices_client  ON invoices(client_id);
CREATE INDEX idx_invoices_project ON invoices(project_id);
CREATE INDEX idx_invoices_status  ON invoices(status);
CREATE INDEX idx_invoices_due     ON invoices(due_date);
CREATE INDEX idx_invoices_number  ON invoices(invoice_number);

CREATE TRIGGER invoices_updated_at BEFORE UPDATE ON invoices
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 7c. Invoice line items ------------------------------------------------------
CREATE TABLE IF NOT EXISTS invoice_line_items (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id  UUID NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
  description TEXT NOT NULL,
  quantity    NUMERIC(10,2) NOT NULL DEFAULT 1,
  unit_price  NUMERIC(14,3) NOT NULL DEFAULT 0,
  amount      NUMERIC(14,3) NOT NULL DEFAULT 0,
  sort_order  INT NOT NULL DEFAULT 0,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_invoice_line_items_invoice ON invoice_line_items(invoice_id);

CREATE TRIGGER invoice_line_items_updated_at BEFORE UPDATE ON invoice_line_items
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 7d. Payments ----------------------------------------------------------------
CREATE TABLE IF NOT EXISTS payments (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id    UUID NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
  amount        NUMERIC(14,3) NOT NULL,
  currency      TEXT NOT NULL DEFAULT 'JOD',
  payment_date  DATE NOT NULL DEFAULT CURRENT_DATE,
  payment_method TEXT,
  reference     TEXT,
  notes         TEXT,
  recorded_by   UUID REFERENCES employees(id) ON DELETE SET NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_payments_invoice ON payments(invoice_id);
CREATE INDEX idx_payments_date    ON payments(payment_date);

-- ---------------------------------------------------------------------------
-- 8. FINANCE MODULE
-- ---------------------------------------------------------------------------

-- 8a. Payroll runs ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS payroll_runs (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  period_start  DATE NOT NULL,
  period_end    DATE NOT NULL,
  run_date      DATE NOT NULL DEFAULT CURRENT_DATE,
  status        payroll_status NOT NULL DEFAULT 'draft',
  total_gross   NUMERIC(14,3) NOT NULL DEFAULT 0,
  total_deductions NUMERIC(14,3) NOT NULL DEFAULT 0,
  total_net     NUMERIC(14,3) NOT NULL DEFAULT 0,
  currency      TEXT NOT NULL DEFAULT 'JOD',
  notes         TEXT,
  processed_by  UUID REFERENCES employees(id) ON DELETE SET NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_payroll_runs_period ON payroll_runs(period_start, period_end);
CREATE INDEX idx_payroll_runs_status ON payroll_runs(status);

CREATE TRIGGER payroll_runs_updated_at BEFORE UPDATE ON payroll_runs
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 8b. Payroll items (per employee per run) ------------------------------------
CREATE TABLE IF NOT EXISTS payroll_items (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  payroll_run_id  UUID NOT NULL REFERENCES payroll_runs(id) ON DELETE CASCADE,
  employee_id     UUID NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  base_salary     NUMERIC(12,3) NOT NULL DEFAULT 0,
  overtime_pay    NUMERIC(12,3) NOT NULL DEFAULT 0,
  bonuses         NUMERIC(12,3) NOT NULL DEFAULT 0,
  commissions     NUMERIC(12,3) NOT NULL DEFAULT 0,
  gross_pay       NUMERIC(12,3) NOT NULL DEFAULT 0,
  tax_deduction   NUMERIC(12,3) NOT NULL DEFAULT 0,
  social_security NUMERIC(12,3) NOT NULL DEFAULT 0,
  other_deductions NUMERIC(12,3) NOT NULL DEFAULT 0,
  net_pay         NUMERIC(12,3) NOT NULL DEFAULT 0,
  currency        TEXT NOT NULL DEFAULT 'JOD',
  notes           TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(payroll_run_id, employee_id)
);

CREATE INDEX idx_payroll_items_run      ON payroll_items(payroll_run_id);
CREATE INDEX idx_payroll_items_employee ON payroll_items(employee_id);

CREATE TRIGGER payroll_items_updated_at BEFORE UPDATE ON payroll_items
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 8c. Expenses ----------------------------------------------------------------
CREATE TABLE IF NOT EXISTS expenses (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id   UUID NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  project_id    UUID REFERENCES projects(id) ON DELETE SET NULL,
  category      TEXT NOT NULL,             -- 'travel','meals','supplies','software','other'
  description   TEXT NOT NULL,
  amount        NUMERIC(12,3) NOT NULL,
  currency      TEXT NOT NULL DEFAULT 'JOD',
  expense_date  DATE NOT NULL DEFAULT CURRENT_DATE,
  receipt_url   TEXT,
  status        expense_status NOT NULL DEFAULT 'pending',
  approved_by   UUID REFERENCES employees(id) ON DELETE SET NULL,
  approved_at   TIMESTAMPTZ,
  notes         TEXT,
  metadata      JSONB DEFAULT '{}'::JSONB,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_expenses_employee ON expenses(employee_id);
CREATE INDEX idx_expenses_project  ON expenses(project_id);
CREATE INDEX idx_expenses_status   ON expenses(status);
CREATE INDEX idx_expenses_date     ON expenses(expense_date);

CREATE TRIGGER expenses_updated_at BEFORE UPDATE ON expenses
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 8d. Commissions -------------------------------------------------------------
CREATE TABLE IF NOT EXISTS commissions (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id   UUID NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  deal_id       UUID REFERENCES crm_deals(id) ON DELETE SET NULL,
  invoice_id    UUID REFERENCES invoices(id) ON DELETE SET NULL,
  amount        NUMERIC(12,3) NOT NULL,
  currency      TEXT NOT NULL DEFAULT 'JOD',
  rate          NUMERIC(5,2),              -- percentage
  description   TEXT,
  period_start  DATE,
  period_end    DATE,
  is_paid       BOOLEAN NOT NULL DEFAULT FALSE,
  paid_in_payroll_id UUID REFERENCES payroll_runs(id) ON DELETE SET NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_commissions_employee ON commissions(employee_id);
CREATE INDEX idx_commissions_deal     ON commissions(deal_id);

CREATE TRIGGER commissions_updated_at BEFORE UPDATE ON commissions
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ---------------------------------------------------------------------------
-- 9. ANNOUNCEMENTS MODULE
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS announcements (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title       TEXT NOT NULL,
  body        TEXT NOT NULL,
  priority    announcement_priority NOT NULL DEFAULT 'normal',
  author_id   UUID REFERENCES employees(id) ON DELETE SET NULL,
  is_pinned   BOOLEAN NOT NULL DEFAULT FALSE,
  published_at TIMESTAMPTZ DEFAULT NOW(),
  expires_at  TIMESTAMPTZ,
  target_departments UUID[] DEFAULT '{}',   -- empty = all departments
  tags        JSONB DEFAULT '[]'::JSONB,
  metadata    JSONB DEFAULT '{}'::JSONB,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_announcements_published ON announcements(published_at DESC);
CREATE INDEX idx_announcements_priority  ON announcements(priority);
CREATE INDEX idx_announcements_author    ON announcements(author_id);

CREATE TRIGGER announcements_updated_at BEFORE UPDATE ON announcements
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Announcement read receipts
CREATE TABLE IF NOT EXISTS announcement_reads (
  announcement_id UUID NOT NULL REFERENCES announcements(id) ON DELETE CASCADE,
  employee_id     UUID NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  read_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (announcement_id, employee_id)
);

-- ---------------------------------------------------------------------------
-- 10. FILE MANAGER
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS files (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name          TEXT NOT NULL,
  type          file_type NOT NULL DEFAULT 'file',
  mime_type     TEXT,
  size_bytes    BIGINT DEFAULT 0,
  storage_path  TEXT,                        -- Supabase Storage path
  parent_id     UUID REFERENCES files(id) ON DELETE CASCADE,
  project_id    UUID REFERENCES projects(id) ON DELETE SET NULL,
  uploaded_by   UUID REFERENCES employees(id) ON DELETE SET NULL,
  is_shared     BOOLEAN NOT NULL DEFAULT FALSE,
  shared_with   UUID[] DEFAULT '{}',         -- employee IDs
  description   TEXT,
  tags          JSONB DEFAULT '[]'::JSONB,
  metadata      JSONB DEFAULT '{}'::JSONB,
  version       INT NOT NULL DEFAULT 1,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_files_parent   ON files(parent_id);
CREATE INDEX idx_files_project  ON files(project_id);
CREATE INDEX idx_files_uploaded ON files(uploaded_by);
CREATE INDEX idx_files_type     ON files(type);

CREATE TRIGGER files_updated_at BEFORE UPDATE ON files
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- File version history
CREATE TABLE IF NOT EXISTS file_versions (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  file_id       UUID NOT NULL REFERENCES files(id) ON DELETE CASCADE,
  version       INT NOT NULL,
  storage_path  TEXT NOT NULL,
  size_bytes    BIGINT DEFAULT 0,
  uploaded_by   UUID REFERENCES employees(id) ON DELETE SET NULL,
  change_notes  TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_file_versions_file ON file_versions(file_id);

-- ---------------------------------------------------------------------------
-- 11. NOTIFICATIONS (in-app)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS notifications (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title       TEXT NOT NULL,
  body        TEXT,
  link        TEXT,             -- deep link within the app
  is_read     BOOLEAN NOT NULL DEFAULT FALSE,
  category    TEXT,             -- 'hr','project','crm','billing','system'
  metadata    JSONB DEFAULT '{}'::JSONB,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_notifications_user    ON notifications(user_id);
CREATE INDEX idx_notifications_unread  ON notifications(user_id, is_read) WHERE NOT is_read;
CREATE INDEX idx_notifications_created ON notifications(created_at DESC);

-- ===========================================================================
-- 12. ROW LEVEL SECURITY (RLS)
-- ===========================================================================

-- Helper: check if the current user is an admin
CREATE OR REPLACE FUNCTION is_admin()
RETURNS BOOLEAN AS $$
  SELECT COALESCE(
    (SELECT is_admin FROM profiles WHERE id = auth.uid()),
    FALSE
  );
$$ LANGUAGE sql SECURITY DEFINER STABLE;

-- Helper: get current employee id
CREATE OR REPLACE FUNCTION current_employee_id()
RETURNS UUID AS $$
  SELECT id FROM employees WHERE user_id = auth.uid() LIMIT 1;
$$ LANGUAGE sql SECURITY DEFINER STABLE;

-- Enable RLS on every table
ALTER TABLE roles              ENABLE ROW LEVEL SECURITY;
ALTER TABLE permissions        ENABLE ROW LEVEL SECURITY;
ALTER TABLE role_permissions   ENABLE ROW LEVEL SECURITY;
ALTER TABLE profiles           ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_log          ENABLE ROW LEVEL SECURITY;
ALTER TABLE departments        ENABLE ROW LEVEL SECURITY;
ALTER TABLE employees          ENABLE ROW LEVEL SECURITY;
ALTER TABLE leave_balances     ENABLE ROW LEVEL SECURITY;
ALTER TABLE leave_requests     ENABLE ROW LEVEL SECURITY;
ALTER TABLE timesheets         ENABLE ROW LEVEL SECURITY;
ALTER TABLE timesheet_entries  ENABLE ROW LEVEL SECURITY;
ALTER TABLE projects           ENABLE ROW LEVEL SECURITY;
ALTER TABLE project_members    ENABLE ROW LEVEL SECURITY;
ALTER TABLE kanban_columns     ENABLE ROW LEVEL SECURITY;
ALTER TABLE kanban_cards       ENABLE ROW LEVEL SECURITY;
ALTER TABLE card_comments      ENABLE ROW LEVEL SECURITY;
ALTER TABLE whiteboards        ENABLE ROW LEVEL SECURITY;
ALTER TABLE crm_contacts       ENABLE ROW LEVEL SECURITY;
ALTER TABLE crm_activities     ENABLE ROW LEVEL SECURITY;
ALTER TABLE crm_notes          ENABLE ROW LEVEL SECURITY;
ALTER TABLE crm_deals          ENABLE ROW LEVEL SECURITY;
ALTER TABLE clients            ENABLE ROW LEVEL SECURITY;
ALTER TABLE invoices           ENABLE ROW LEVEL SECURITY;
ALTER TABLE invoice_line_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments           ENABLE ROW LEVEL SECURITY;
ALTER TABLE payroll_runs       ENABLE ROW LEVEL SECURITY;
ALTER TABLE payroll_items      ENABLE ROW LEVEL SECURITY;
ALTER TABLE expenses           ENABLE ROW LEVEL SECURITY;
ALTER TABLE commissions        ENABLE ROW LEVEL SECURITY;
ALTER TABLE announcements      ENABLE ROW LEVEL SECURITY;
ALTER TABLE announcement_reads ENABLE ROW LEVEL SECURITY;
ALTER TABLE files              ENABLE ROW LEVEL SECURITY;
ALTER TABLE file_versions      ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications      ENABLE ROW LEVEL SECURITY;

-- ---- POLICY PATTERN: authenticated can SELECT, admins can INSERT/UPDATE/DELETE ----

-- Macro-style: for each table create 4 policies
-- (Using DO blocks to keep it DRY)

DO $$
DECLARE
  tbl TEXT;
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
    'files','file_versions'
  ];
BEGIN
  FOREACH tbl IN ARRAY tbls LOOP
    -- SELECT: any authenticated user
    EXECUTE format(
      'CREATE POLICY %I ON %I FOR SELECT TO authenticated USING (true)',
      tbl || '_select_authenticated', tbl
    );
    -- INSERT: admins only
    EXECUTE format(
      'CREATE POLICY %I ON %I FOR INSERT TO authenticated WITH CHECK (is_admin())',
      tbl || '_insert_admin', tbl
    );
    -- UPDATE: admins only
    EXECUTE format(
      'CREATE POLICY %I ON %I FOR UPDATE TO authenticated USING (is_admin()) WITH CHECK (is_admin())',
      tbl || '_update_admin', tbl
    );
    -- DELETE: admins only
    EXECUTE format(
      'CREATE POLICY %I ON %I FOR DELETE TO authenticated USING (is_admin())',
      tbl || '_delete_admin', tbl
    );
  END LOOP;
END $$;

-- ---- SPECIAL POLICIES ----

-- Profiles: users can read all, but only update their own row
CREATE POLICY profiles_select_authenticated ON profiles FOR SELECT TO authenticated USING (true);
CREATE POLICY profiles_insert_self ON profiles FOR INSERT TO authenticated WITH CHECK (id = auth.uid() OR is_admin());
CREATE POLICY profiles_update_self ON profiles FOR UPDATE TO authenticated USING (id = auth.uid() OR is_admin()) WITH CHECK (id = auth.uid() OR is_admin());
CREATE POLICY profiles_delete_admin ON profiles FOR DELETE TO authenticated USING (is_admin());

-- Audit log: admins only for all operations
CREATE POLICY audit_log_select_admin ON audit_log FOR SELECT TO authenticated USING (is_admin());
CREATE POLICY audit_log_insert_system ON audit_log FOR INSERT TO authenticated WITH CHECK (true); -- any authenticated can create log entries
CREATE POLICY audit_log_update_deny ON audit_log FOR UPDATE TO authenticated USING (false); -- audit log is immutable
CREATE POLICY audit_log_delete_deny ON audit_log FOR DELETE TO authenticated USING (false);

-- Notifications: users see only their own
CREATE POLICY notifications_select_own ON notifications FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY notifications_insert_system ON notifications FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY notifications_update_own ON notifications FOR UPDATE TO authenticated USING (user_id = auth.uid());
CREATE POLICY notifications_delete_own ON notifications FOR DELETE TO authenticated USING (user_id = auth.uid());

-- ---- SELF-SERVICE POLICIES (employees can manage their own data) ----

-- Leave requests: employees can insert their own
CREATE POLICY leave_requests_insert_self ON leave_requests
  FOR INSERT TO authenticated
  WITH CHECK (employee_id = current_employee_id());

-- Leave requests: employees can update their own (only pending ones)
CREATE POLICY leave_requests_update_self ON leave_requests
  FOR UPDATE TO authenticated
  USING (employee_id = current_employee_id() AND status = 'pending');

-- Timesheets: employees can insert their own
CREATE POLICY timesheets_insert_self ON timesheets
  FOR INSERT TO authenticated
  WITH CHECK (employee_id = current_employee_id());

-- Timesheets: employees can update their own drafts
CREATE POLICY timesheets_update_self ON timesheets
  FOR UPDATE TO authenticated
  USING (employee_id = current_employee_id() AND status = 'draft');

-- Timesheet entries: employees can manage their own
CREATE POLICY timesheet_entries_insert_self ON timesheet_entries
  FOR INSERT TO authenticated
  WITH CHECK (
    timesheet_id IN (
      SELECT id FROM timesheets WHERE employee_id = current_employee_id()
    )
  );

-- Expenses: employees can insert their own
CREATE POLICY expenses_insert_self ON expenses
  FOR INSERT TO authenticated
  WITH CHECK (employee_id = current_employee_id());

-- Expenses: employees can update their own pending expenses
CREATE POLICY expenses_update_self ON expenses
  FOR UPDATE TO authenticated
  USING (employee_id = current_employee_id() AND status = 'pending');

-- Kanban cards: project members can insert/update
CREATE POLICY kanban_cards_insert_member ON kanban_cards
  FOR INSERT TO authenticated
  WITH CHECK (
    project_id IN (
      SELECT project_id FROM project_members WHERE employee_id = current_employee_id()
    )
  );

CREATE POLICY kanban_cards_update_member ON kanban_cards
  FOR UPDATE TO authenticated
  USING (
    project_id IN (
      SELECT project_id FROM project_members WHERE employee_id = current_employee_id()
    )
  );

-- Card comments: project members can insert
CREATE POLICY card_comments_insert_member ON card_comments
  FOR INSERT TO authenticated
  WITH CHECK (
    card_id IN (
      SELECT kc.id FROM kanban_cards kc
      JOIN project_members pm ON pm.project_id = kc.project_id
      WHERE pm.employee_id = current_employee_id()
    )
  );

-- Announcement reads: employees can mark their own
CREATE POLICY announcement_reads_insert_self ON announcement_reads
  FOR INSERT TO authenticated
  WITH CHECK (employee_id = current_employee_id());

-- Files: uploaders can update their own files
CREATE POLICY files_insert_self ON files
  FOR INSERT TO authenticated
  WITH CHECK (uploaded_by = current_employee_id() OR is_admin());

CREATE POLICY files_update_self ON files
  FOR UPDATE TO authenticated
  USING (uploaded_by = current_employee_id() OR is_admin());

-- ===========================================================================
-- 13. UTILITY VIEWS
-- ===========================================================================

-- Employee directory with department
CREATE OR REPLACE VIEW v_employee_directory AS
SELECT
  e.id,
  e.employee_number,
  e.first_name,
  e.last_name,
  e.first_name || ' ' || e.last_name AS full_name,
  e.email,
  e.phone,
  e.job_title,
  e.status,
  e.hire_date,
  e.avatar_url,
  d.name AS department_name,
  m.first_name || ' ' || m.last_name AS manager_name,
  e.manager_id,
  e.department_id
FROM employees e
LEFT JOIN departments d ON d.id = e.department_id
LEFT JOIN employees m ON m.id = e.manager_id
WHERE e.status = 'active';

-- Invoice summary
CREATE OR REPLACE VIEW v_invoice_summary AS
SELECT
  i.id,
  i.invoice_number,
  i.status,
  i.issue_date,
  i.due_date,
  i.total,
  i.amount_paid,
  i.total - i.amount_paid AS balance_due,
  i.currency,
  c.name AS client_name,
  p.name AS project_name
FROM invoices i
JOIN clients c ON c.id = i.client_id
LEFT JOIN projects p ON p.id = i.project_id;

-- Leave balance overview
CREATE OR REPLACE VIEW v_leave_overview AS
SELECT
  lb.employee_id,
  e.first_name || ' ' || e.last_name AS employee_name,
  lb.leave_type,
  lb.year,
  lb.total_days,
  lb.used_days,
  lb.pending_days,
  lb.total_days - lb.used_days - lb.pending_days AS available_days
FROM leave_balances lb
JOIN employees e ON e.id = lb.employee_id;

-- ===========================================================================
-- 14. DATABASE FUNCTIONS
-- ===========================================================================

-- Function to calculate invoice totals from line items
CREATE OR REPLACE FUNCTION recalculate_invoice_totals()
RETURNS TRIGGER AS $$
BEGIN
  UPDATE invoices SET
    subtotal = (SELECT COALESCE(SUM(amount), 0) FROM invoice_line_items WHERE invoice_id = COALESCE(NEW.invoice_id, OLD.invoice_id)),
    tax_amount = (SELECT COALESCE(SUM(amount), 0) FROM invoice_line_items WHERE invoice_id = COALESCE(NEW.invoice_id, OLD.invoice_id)) * (tax_rate / 100),
    total = (SELECT COALESCE(SUM(amount), 0) FROM invoice_line_items WHERE invoice_id = COALESCE(NEW.invoice_id, OLD.invoice_id))
          * (1 + tax_rate / 100) - discount
  WHERE id = COALESCE(NEW.invoice_id, OLD.invoice_id);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER trg_recalc_invoice
  AFTER INSERT OR UPDATE OR DELETE ON invoice_line_items
  FOR EACH ROW EXECUTE FUNCTION recalculate_invoice_totals();

-- Function to update payment totals on invoice
CREATE OR REPLACE FUNCTION update_invoice_payment()
RETURNS TRIGGER AS $$
BEGIN
  UPDATE invoices SET
    amount_paid = (SELECT COALESCE(SUM(amount), 0) FROM payments WHERE invoice_id = COALESCE(NEW.invoice_id, OLD.invoice_id)),
    status = CASE
      WHEN (SELECT COALESCE(SUM(amount), 0) FROM payments WHERE invoice_id = COALESCE(NEW.invoice_id, OLD.invoice_id)) >= total THEN 'paid'
      WHEN (SELECT COALESCE(SUM(amount), 0) FROM payments WHERE invoice_id = COALESCE(NEW.invoice_id, OLD.invoice_id)) > 0 THEN 'partially_paid'
      ELSE status
    END
  WHERE id = COALESCE(NEW.invoice_id, OLD.invoice_id);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER trg_update_invoice_payment
  AFTER INSERT OR UPDATE OR DELETE ON payments
  FOR EACH ROW EXECUTE FUNCTION update_invoice_payment();

-- Function: auto-create profile on auth.users insert
-- Notes:
--   SET search_path = public  → required so the function resolves `profiles`
--                               under the auth admin's restricted search_path
--   ON CONFLICT DO NOTHING    → idempotent (manual profile inserts won't dup)
--   EXCEPTION WHEN OTHERS     → never block auth on profile errors
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email)
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'handle_new_user failed: %', SQLERRM;
  RETURN NEW;
END;
$$;

-- Trigger on auth.users (Supabase built-in)
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ===========================================================================
-- 15. SEED DATA
-- ===========================================================================

-- ---------------------------------------------------------------------------
-- 15a. Roles
-- ---------------------------------------------------------------------------
INSERT INTO roles (id, name, description, is_system, permissions) VALUES
  ('a0000000-0000-0000-0000-000000000001', 'Super Admin', 'Full system access', TRUE, '["*"]'::JSONB),
  ('a0000000-0000-0000-0000-000000000002', 'Admin', 'Administrative access', TRUE, '["admin.*"]'::JSONB),
  ('a0000000-0000-0000-0000-000000000003', 'Manager', 'Department/team management', FALSE, '["hr.read","hr.approve","projects.*","crm.*","billing.read"]'::JSONB),
  ('a0000000-0000-0000-0000-000000000004', 'Employee', 'Standard employee access', FALSE, '["hr.self","projects.member","crm.read","announcements.read"]'::JSONB),
  ('a0000000-0000-0000-0000-000000000005', 'Finance', 'Finance team access', FALSE, '["finance.*","billing.*","hr.read"]'::JSONB),
  ('a0000000-0000-0000-0000-000000000006', 'Legal', 'Legal team access', FALSE, '["hr.read","crm.read","billing.read","legal.*"]'::JSONB)
ON CONFLICT (name) DO NOTHING;

-- ---------------------------------------------------------------------------
-- 15b. Departments
-- ---------------------------------------------------------------------------
INSERT INTO departments (id, name, description) VALUES
  ('d0000000-0000-0000-0000-000000000001', 'Executive', 'C-Suite and executive leadership'),
  ('d0000000-0000-0000-0000-000000000002', 'Technology', 'Engineering, IT, and technical operations'),
  ('d0000000-0000-0000-0000-000000000003', 'Operations', 'Business operations and project delivery'),
  ('d0000000-0000-0000-0000-000000000004', 'Legal', 'Legal and compliance'),
  ('d0000000-0000-0000-0000-000000000005', 'Finance', 'Finance, accounting, and payroll'),
  ('d0000000-0000-0000-0000-000000000006', 'Design', 'UI/UX and graphic design'),
  ('d0000000-0000-0000-0000-000000000007', 'Professional Services', 'Consulting and client services')
ON CONFLICT (name) DO NOTHING;

-- Set parent departments
UPDATE departments SET parent_id = 'd0000000-0000-0000-0000-000000000001' WHERE id IN (
  'd0000000-0000-0000-0000-000000000002',
  'd0000000-0000-0000-0000-000000000003',
  'd0000000-0000-0000-0000-000000000004',
  'd0000000-0000-0000-0000-000000000005'
);
UPDATE departments SET parent_id = 'd0000000-0000-0000-0000-000000000002' WHERE id = 'd0000000-0000-0000-0000-000000000006';

-- ---------------------------------------------------------------------------
-- 15c. Employees (15 staff)
-- ---------------------------------------------------------------------------
INSERT INTO employees (id, employee_number, first_name, last_name, email, phone, job_title, department_id, manager_id, hire_date, status, salary) VALUES
  -- C-Suite
  ('e0000000-0000-0000-0000-000000000001', 'MAGS-001', 'Rami',    'Salihieh',    'rami@maborckgroup.com',    '+962-79-000-0001', 'Chief Executive Officer',   'd0000000-0000-0000-0000-000000000001', NULL,                                       '2020-01-01', 'active', 8000.000),
  ('e0000000-0000-0000-0000-000000000002', 'MAGS-002', 'Hasan',   'Darwish',     'hasan@maborckgroup.com',   '+962-79-000-0002', 'Chief Technology Officer',  'd0000000-0000-0000-0000-000000000002', 'e0000000-0000-0000-0000-000000000001', '2020-02-01', 'active', 7000.000),
  ('e0000000-0000-0000-0000-000000000003', 'MAGS-003', 'Hamzeh',  'Al Yousef',   'hamzeh@maborckgroup.com',  '+962-79-000-0003', 'Chief Operating Officer',   'd0000000-0000-0000-0000-000000000003', 'e0000000-0000-0000-0000-000000000001', '2020-03-01', 'active', 7000.000),
  ('e0000000-0000-0000-0000-000000000004', 'MAGS-004', 'Hussein', 'Al Smadi',    'hussein@maborckgroup.com', '+962-79-000-0004', 'Chief Legal Counsel',       'd0000000-0000-0000-0000-000000000004', 'e0000000-0000-0000-0000-000000000001', '2020-04-01', 'active', 6500.000),
  ('e0000000-0000-0000-0000-000000000005', 'MAGS-005', 'Mutaz',   'Al Yousef',   'mutaz@maborckgroup.com',   '+962-79-000-0005', 'Chief Financial Officer',   'd0000000-0000-0000-0000-000000000005', 'e0000000-0000-0000-0000-000000000001', '2020-05-01', 'active', 7000.000),

  -- Tech team
  ('e0000000-0000-0000-0000-000000000006', 'MAGS-006', 'Zina',    'Tamimi',      'zina@maborckgroup.com',    '+962-79-000-0006', 'Technical Team Lead',       'd0000000-0000-0000-0000-000000000002', 'e0000000-0000-0000-0000-000000000002', '2021-01-15', 'active', 4500.000),
  ('e0000000-0000-0000-0000-000000000007', 'MAGS-007', 'Merna',   'Haddad',      'merna@maborckgroup.com',   '+962-79-000-0007', 'IT Operations Lead',        'd0000000-0000-0000-0000-000000000002', 'e0000000-0000-0000-0000-000000000002', '2021-03-01', 'active', 4000.000),
  ('e0000000-0000-0000-0000-000000000008', 'MAGS-008', 'Omar',    'Nassar',      'omar@maborckgroup.com',    '+962-79-000-0008', 'Junior Developer',          'd0000000-0000-0000-0000-000000000002', 'e0000000-0000-0000-0000-000000000006', '2023-06-01', 'active', 1800.000),

  -- Design
  ('e0000000-0000-0000-0000-000000000009', 'MAGS-009', 'Tala',    'Qasem',       'tala@maborckgroup.com',    '+962-79-000-0009', 'Designer',                  'd0000000-0000-0000-0000-000000000006', 'e0000000-0000-0000-0000-000000000006', '2022-09-01', 'active', 2500.000),

  -- Professional Services - Senior Associates
  ('e0000000-0000-0000-0000-000000000010', 'MAGS-010', 'Nour',    'Abdallah',    'nour@maborckgroup.com',    '+962-79-000-0010', 'Senior Associate',          'd0000000-0000-0000-0000-000000000007', 'e0000000-0000-0000-0000-000000000003', '2021-08-01', 'active', 3500.000),
  ('e0000000-0000-0000-0000-000000000011', 'MAGS-011', 'Syd',     'Malkawi',     'syd@maborckgroup.com',     '+962-79-000-0011', 'Senior Associate',          'd0000000-0000-0000-0000-000000000007', 'e0000000-0000-0000-0000-000000000003', '2021-09-01', 'active', 3500.000),
  ('e0000000-0000-0000-0000-000000000012', 'MAGS-012', 'Eqab',    'Obeidat',     'eqab@maborckgroup.com',    '+962-79-000-0012', 'Senior Associate',          'd0000000-0000-0000-0000-000000000007', 'e0000000-0000-0000-0000-000000000003', '2021-10-01', 'active', 3500.000),

  -- Professional Services - Associates
  ('e0000000-0000-0000-0000-000000000013', 'MAGS-013', 'Chris',   'Anderson',    'chris@maborckgroup.com',   '+962-79-000-0013', 'Associate',                 'd0000000-0000-0000-0000-000000000007', 'e0000000-0000-0000-0000-000000000003', '2022-03-01', 'active', 2500.000),
  ('e0000000-0000-0000-0000-000000000014', 'MAGS-014', 'Jenny',   'Parker',      'jenny@maborckgroup.com',   '+962-79-000-0014', 'Associate',                 'd0000000-0000-0000-0000-000000000007', 'e0000000-0000-0000-0000-000000000003', '2022-05-01', 'active', 2500.000),
  ('e0000000-0000-0000-0000-000000000015', 'MAGS-015', 'Charlie', 'Brooks',      'charlie@maborckgroup.com', '+962-79-000-0015', 'Associate',                 'd0000000-0000-0000-0000-000000000007', 'e0000000-0000-0000-0000-000000000003', '2022-07-01', 'active', 2500.000)
ON CONFLICT (email) DO NOTHING;

-- Update department heads
UPDATE departments SET head_id = 'e0000000-0000-0000-0000-000000000001' WHERE id = 'd0000000-0000-0000-0000-000000000001';
UPDATE departments SET head_id = 'e0000000-0000-0000-0000-000000000002' WHERE id = 'd0000000-0000-0000-0000-000000000002';
UPDATE departments SET head_id = 'e0000000-0000-0000-0000-000000000003' WHERE id = 'd0000000-0000-0000-0000-000000000003';
UPDATE departments SET head_id = 'e0000000-0000-0000-0000-000000000004' WHERE id = 'd0000000-0000-0000-0000-000000000004';
UPDATE departments SET head_id = 'e0000000-0000-0000-0000-000000000005' WHERE id = 'd0000000-0000-0000-0000-000000000005';
UPDATE departments SET head_id = 'e0000000-0000-0000-0000-000000000006' WHERE id = 'd0000000-0000-0000-0000-000000000006';
UPDATE departments SET head_id = 'e0000000-0000-0000-0000-000000000003' WHERE id = 'd0000000-0000-0000-0000-000000000007';

-- ---------------------------------------------------------------------------
-- 15d. Leave balances (2026)
-- ---------------------------------------------------------------------------
INSERT INTO leave_balances (employee_id, leave_type, year, total_days, used_days, pending_days)
SELECT
  e.id,
  lt.leave_type,
  2026,
  CASE lt.leave_type
    WHEN 'annual' THEN 21
    WHEN 'sick'   THEN 14
    ELSE 0
  END,
  0,
  0
FROM employees e
CROSS JOIN (VALUES ('annual'::leave_type), ('sick'::leave_type)) AS lt(leave_type)
ON CONFLICT (employee_id, leave_type, year) DO NOTHING;

-- ---------------------------------------------------------------------------
-- 15e. Projects (3 projects with kanban boards)
-- ---------------------------------------------------------------------------
INSERT INTO projects (id, name, code, description, status, owner_id, start_date, target_end_date, budget, color) VALUES
  ('b0000000-0000-0000-0000-000000000001', 'MAGS Internal Portal',  'MAGS',  'Internal ERP and employee portal for MAGS Advisory Group',                 'active', 'e0000000-0000-0000-0000-000000000002', '2025-09-01', '2026-06-30', 50000.000, '#4F46E5'),
  ('b0000000-0000-0000-0000-000000000002', 'ZLEND Platform',        'ZLEND', 'Fintech lending platform development for ZLEND',                           'active', 'e0000000-0000-0000-0000-000000000002', '2025-06-01', '2026-12-31', 120000.000, '#059669'),
  ('b0000000-0000-0000-0000-000000000003', 'BCG Consulting Project','BCG',   'Strategic consulting engagement with BCG partnership',                      'active', 'e0000000-0000-0000-0000-000000000003', '2026-01-15', '2026-09-30', 85000.000, '#DC2626')
ON CONFLICT (code) DO NOTHING;

-- Project members
INSERT INTO project_members (project_id, employee_id, role) VALUES
  -- MAGS project
  ('b0000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000002', 'owner'),
  ('b0000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000006', 'manager'),
  ('b0000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000007', 'member'),
  ('b0000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000008', 'member'),
  ('b0000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000009', 'member'),
  -- ZLEND project
  ('b0000000-0000-0000-0000-000000000002', 'e0000000-0000-0000-0000-000000000002', 'owner'),
  ('b0000000-0000-0000-0000-000000000002', 'e0000000-0000-0000-0000-000000000006', 'manager'),
  ('b0000000-0000-0000-0000-000000000002', 'e0000000-0000-0000-0000-000000000008', 'member'),
  ('b0000000-0000-0000-0000-000000000002', 'e0000000-0000-0000-0000-000000000009', 'member'),
  ('b0000000-0000-0000-0000-000000000002', 'e0000000-0000-0000-0000-000000000010', 'member'),
  -- BCG project
  ('b0000000-0000-0000-0000-000000000003', 'e0000000-0000-0000-0000-000000000003', 'owner'),
  ('b0000000-0000-0000-0000-000000000003', 'e0000000-0000-0000-0000-000000000010', 'manager'),
  ('b0000000-0000-0000-0000-000000000003', 'e0000000-0000-0000-0000-000000000011', 'member'),
  ('b0000000-0000-0000-0000-000000000003', 'e0000000-0000-0000-0000-000000000012', 'member'),
  ('b0000000-0000-0000-0000-000000000003', 'e0000000-0000-0000-0000-000000000013', 'member'),
  ('b0000000-0000-0000-0000-000000000003', 'e0000000-0000-0000-0000-000000000014', 'member')
ON CONFLICT (project_id, employee_id) DO NOTHING;

-- ---------------------------------------------------------------------------
-- 15f. Kanban columns & cards
-- ---------------------------------------------------------------------------

-- MAGS project columns
INSERT INTO kanban_columns (id, project_id, name, position, color) VALUES
  ('cc000000-0000-0000-0001-000000000001', 'b0000000-0000-0000-0000-000000000001', 'Backlog',     0, '#6B7280'),
  ('cc000000-0000-0000-0001-000000000002', 'b0000000-0000-0000-0000-000000000001', 'To Do',       1, '#3B82F6'),
  ('cc000000-0000-0000-0001-000000000003', 'b0000000-0000-0000-0000-000000000001', 'In Progress', 2, '#F59E0B'),
  ('cc000000-0000-0000-0001-000000000004', 'b0000000-0000-0000-0000-000000000001', 'Review',      3, '#8B5CF6'),
  ('cc000000-0000-0000-0001-000000000005', 'b0000000-0000-0000-0000-000000000001', 'Done',        4, '#10B981');

-- ZLEND project columns
INSERT INTO kanban_columns (id, project_id, name, position, color) VALUES
  ('cc000000-0000-0000-0002-000000000001', 'b0000000-0000-0000-0000-000000000002', 'Backlog',     0, '#6B7280'),
  ('cc000000-0000-0000-0002-000000000002', 'b0000000-0000-0000-0000-000000000002', 'To Do',       1, '#3B82F6'),
  ('cc000000-0000-0000-0002-000000000003', 'b0000000-0000-0000-0000-000000000002', 'In Progress', 2, '#F59E0B'),
  ('cc000000-0000-0000-0002-000000000004', 'b0000000-0000-0000-0000-000000000002', 'Review',      3, '#8B5CF6'),
  ('cc000000-0000-0000-0002-000000000005', 'b0000000-0000-0000-0000-000000000002', 'Done',        4, '#10B981');

-- BCG project columns
INSERT INTO kanban_columns (id, project_id, name, position, color) VALUES
  ('cc000000-0000-0000-0003-000000000001', 'b0000000-0000-0000-0000-000000000003', 'Backlog',     0, '#6B7280'),
  ('cc000000-0000-0000-0003-000000000002', 'b0000000-0000-0000-0000-000000000003', 'To Do',       1, '#3B82F6'),
  ('cc000000-0000-0000-0003-000000000003', 'b0000000-0000-0000-0000-000000000003', 'In Progress', 2, '#F59E0B'),
  ('cc000000-0000-0000-0003-000000000004', 'b0000000-0000-0000-0000-000000000003', 'Review',      3, '#8B5CF6'),
  ('cc000000-0000-0000-0003-000000000005', 'b0000000-0000-0000-0000-000000000003', 'Done',        4, '#10B981');

-- MAGS kanban cards
INSERT INTO kanban_cards (column_id, project_id, title, description, position, priority, assignee_id, due_date, labels, checklist) VALUES
  -- Backlog
  ('cc000000-0000-0000-0001-000000000001', 'b0000000-0000-0000-0000-000000000001', 'Implement notification system',       'Real-time notifications using Supabase Realtime',                     0, 'medium', 'e0000000-0000-0000-0000-000000000008', '2026-05-15', '["backend","realtime"]', '[{"text":"Design notification schema","checked":true},{"text":"Build realtime listeners","checked":false},{"text":"Add push notifications","checked":false}]'),
  ('cc000000-0000-0000-0001-000000000001', 'b0000000-0000-0000-0000-000000000001', 'Mobile responsive audit',              'Ensure all pages work on mobile devices',                             1, 'low',    'e0000000-0000-0000-0000-000000000009', '2026-06-01', '["design","mobile"]', '[]'),
  -- To Do
  ('cc000000-0000-0000-0001-000000000002', 'b0000000-0000-0000-0000-000000000001', 'Finance module - Expense reports',     'Build expense submission and approval workflow',                      0, 'high',   'e0000000-0000-0000-0000-000000000006', '2026-04-30', '["frontend","finance"]', '[{"text":"Design expense form","checked":true},{"text":"Build approval flow","checked":false},{"text":"Add receipt upload","checked":false}]'),
  ('cc000000-0000-0000-0001-000000000002', 'b0000000-0000-0000-0000-000000000001', 'File manager integration',             'Implement file sharing and version control',                          1, 'medium', 'e0000000-0000-0000-0000-000000000007', '2026-05-10', '["backend","storage"]', '[]'),
  -- In Progress
  ('cc000000-0000-0000-0001-000000000003', 'b0000000-0000-0000-0000-000000000001', 'HR Module - Leave management',         'Complete leave request and approval system with balance tracking',    0, 'high',   'e0000000-0000-0000-0000-000000000006', '2026-04-25', '["frontend","hr"]', '[{"text":"Leave request form","checked":true},{"text":"Manager approval UI","checked":true},{"text":"Balance calculation","checked":false},{"text":"Calendar integration","checked":false}]'),
  ('cc000000-0000-0000-0001-000000000003', 'b0000000-0000-0000-0000-000000000001', 'CRM Module - Contact management',      'CRUD for contacts with activity tracking',                            1, 'high',   'e0000000-0000-0000-0000-000000000008', '2026-04-28', '["frontend","crm"]', '[{"text":"Contact list view","checked":true},{"text":"Contact detail page","checked":true},{"text":"Activity timeline","checked":false}]'),
  ('cc000000-0000-0000-0001-000000000003', 'b0000000-0000-0000-0000-000000000001', 'Dashboard analytics widgets',          'Build chart components for the main dashboard',                       2, 'medium', 'e0000000-0000-0000-0000-000000000009', '2026-05-05', '["frontend","design"]', '[]'),
  -- Review
  ('cc000000-0000-0000-0001-000000000004', 'b0000000-0000-0000-0000-000000000001', 'Billing module - Invoice generator',   'PDF invoice generation with line items and JOD formatting',           0, 'high',   'e0000000-0000-0000-0000-000000000006', '2026-04-20', '["frontend","billing"]', '[{"text":"Invoice form","checked":true},{"text":"Line items CRUD","checked":true},{"text":"PDF generation","checked":true},{"text":"Email sending","checked":false}]'),
  ('cc000000-0000-0000-0001-000000000004', 'b0000000-0000-0000-0000-000000000001', 'Authentication & RLS setup',           'Supabase Auth integration with role-based access',                    1, 'urgent', 'e0000000-0000-0000-0000-000000000007', '2026-04-18', '["backend","security"]', '[{"text":"Auth flow","checked":true},{"text":"RLS policies","checked":true},{"text":"Role management UI","checked":true},{"text":"Testing","checked":false}]'),
  -- Done
  ('cc000000-0000-0000-0001-000000000005', 'b0000000-0000-0000-0000-000000000001', 'Database schema design',               'Complete PostgreSQL schema for all modules',                          0, 'urgent', 'e0000000-0000-0000-0000-000000000002', '2026-04-10', '["backend","database"]', '[{"text":"Schema design","checked":true},{"text":"Seed data","checked":true},{"text":"RLS policies","checked":true}]'),
  ('cc000000-0000-0000-0001-000000000005', 'b0000000-0000-0000-0000-000000000001', 'UI Design system & component library', 'Tailwind-based component library with MAGS branding',                 1, 'high',   'e0000000-0000-0000-0000-000000000009', '2026-04-05', '["design","frontend"]', '[{"text":"Color palette","checked":true},{"text":"Typography","checked":true},{"text":"Button components","checked":true},{"text":"Form components","checked":true}]'),
  ('cc000000-0000-0000-0001-000000000005', 'b0000000-0000-0000-0000-000000000001', 'Project setup & CI/CD',                'Vite + React project scaffolding with deployment pipeline',           2, 'high',   'e0000000-0000-0000-0000-000000000007', '2026-03-30', '["devops"]', '[{"text":"Vite setup","checked":true},{"text":"ESLint config","checked":true},{"text":"CI pipeline","checked":true},{"text":"Staging deploy","checked":true}]');

-- ZLEND kanban cards
INSERT INTO kanban_cards (column_id, project_id, title, description, position, priority, assignee_id, due_date, labels) VALUES
  ('cc000000-0000-0000-0002-000000000002', 'b0000000-0000-0000-0000-000000000002', 'Loan application form',              'Multi-step loan application with document upload',             0, 'high',   'e0000000-0000-0000-0000-000000000006', '2026-05-01', '["frontend"]'),
  ('cc000000-0000-0000-0002-000000000002', 'b0000000-0000-0000-0000-000000000002', 'Credit scoring engine',              'Integration with credit bureau APIs',                          1, 'urgent', 'e0000000-0000-0000-0000-000000000008', '2026-04-28', '["backend","api"]'),
  ('cc000000-0000-0000-0002-000000000003', 'b0000000-0000-0000-0000-000000000002', 'KYC verification flow',              'Identity verification with document scanning',                 0, 'high',   'e0000000-0000-0000-0000-000000000006', '2026-04-25', '["backend","compliance"]'),
  ('cc000000-0000-0000-0002-000000000003', 'b0000000-0000-0000-0000-000000000002', 'Dashboard UI for loan officers',     'Internal dashboard for reviewing applications',                1, 'medium', 'e0000000-0000-0000-0000-000000000009', '2026-05-10', '["frontend","design"]'),
  ('cc000000-0000-0000-0002-000000000004', 'b0000000-0000-0000-0000-000000000002', 'Payment gateway integration',        'Stripe/local payment integration for repayments',              0, 'high',   'e0000000-0000-0000-0000-000000000008', '2026-04-20', '["backend","payments"]'),
  ('cc000000-0000-0000-0002-000000000005', 'b0000000-0000-0000-0000-000000000002', 'Landing page design',                'Marketing site for ZLEND platform',                            0, 'medium', 'e0000000-0000-0000-0000-000000000009', '2026-04-01', '["design","marketing"]');

-- BCG kanban cards
INSERT INTO kanban_cards (column_id, project_id, title, description, position, priority, assignee_id, due_date, labels) VALUES
  ('cc000000-0000-0000-0003-000000000001', 'b0000000-0000-0000-0000-000000000003', 'Market analysis report',             'Comprehensive market sizing and opportunity analysis',          0, 'high',   'e0000000-0000-0000-0000-000000000011', '2026-05-15', '["research"]'),
  ('cc000000-0000-0000-0003-000000000002', 'b0000000-0000-0000-0000-000000000003', 'Competitor benchmarking',            'Detailed competitor analysis with SWOT framework',              0, 'high',   'e0000000-0000-0000-0000-000000000012', '2026-05-01', '["research","strategy"]'),
  ('cc000000-0000-0000-0003-000000000003', 'b0000000-0000-0000-0000-000000000003', 'Client workshop preparation',        'Prepare materials for strategy workshop',                        0, 'urgent', 'e0000000-0000-0000-0000-000000000010', '2026-04-22', '["client","presentation"]'),
  ('cc000000-0000-0000-0003-000000000003', 'b0000000-0000-0000-0000-000000000003', 'Financial modeling',                 'Build 5-year financial projections',                            1, 'high',   'e0000000-0000-0000-0000-000000000013', '2026-04-28', '["finance","modeling"]'),
  ('cc000000-0000-0000-0003-000000000004', 'b0000000-0000-0000-0000-000000000003', 'Stakeholder interview summaries',    'Synthesize findings from 12 stakeholder interviews',            0, 'medium', 'e0000000-0000-0000-0000-000000000014', '2026-04-18', '["research","client"]'),
  ('cc000000-0000-0000-0003-000000000005', 'b0000000-0000-0000-0000-000000000003', 'Project kickoff deck',               'Initial project scope and timeline presentation',               0, 'high',   'e0000000-0000-0000-0000-000000000010', '2026-02-01', '["presentation"]');

-- ---------------------------------------------------------------------------
-- 15g. CRM Contacts (4 contacts)
-- ---------------------------------------------------------------------------
INSERT INTO crm_contacts (id, first_name, last_name, email, phone, company, job_title, contact_type, source, owner_id, city, country) VALUES
  ('cc000000-0000-0000-0000-000000000001', 'Sarah',  'Khalil',     'sarah.khalil@techventures.jo',   '+962-79-100-0001', 'Tech Ventures JO',          'Managing Director',        'client',   'referral',  'e0000000-0000-0000-0000-000000000003', 'Amman', 'Jordan'),
  ('cc000000-0000-0000-0000-000000000002', 'Tariq',  'Mansour',    'tariq.mansour@capitalfund.com',  '+962-79-100-0002', 'Capital Fund International', 'Investment Manager',       'prospect', 'cold_call', 'e0000000-0000-0000-0000-000000000003', 'Amman', 'Jordan'),
  ('cc000000-0000-0000-0000-000000000003', 'Lina',   'Ayyoub',     'lina.ayyoub@greenenergyjo.com',  '+962-79-100-0003', 'Green Energy Jordan',        'CEO',                     'lead',     'website',   'e0000000-0000-0000-0000-000000000010', 'Amman', 'Jordan'),
  ('cc000000-0000-0000-0000-000000000004', 'Karim',  'Al Rifai',   'karim@alrifai-holdings.com',     '+962-79-100-0004', 'Al Rifai Holdings',          'Head of Strategy',        'client',   'referral',  'e0000000-0000-0000-0000-000000000003', 'Amman', 'Jordan')
ON CONFLICT DO NOTHING;

-- CRM Activities
INSERT INTO crm_activities (contact_id, activity_type, subject, description, performed_by, scheduled_at, is_completed) VALUES
  ('cc000000-0000-0000-0000-000000000001', 'meeting',   'Quarterly review meeting',       'Discuss Q1 deliverables and Q2 roadmap',                       'e0000000-0000-0000-0000-000000000003', '2026-04-20 10:00:00+03', FALSE),
  ('cc000000-0000-0000-0000-000000000001', 'email',     'Sent project update',            'Monthly status report for ongoing engagement',                 'e0000000-0000-0000-0000-000000000010', '2026-04-10 14:00:00+03', TRUE),
  ('cc000000-0000-0000-0000-000000000002', 'call',      'Discovery call',                 'Initial call to understand investment portfolio needs',         'e0000000-0000-0000-0000-000000000003', '2026-04-15 11:00:00+03', TRUE),
  ('cc000000-0000-0000-0000-000000000002', 'follow_up', 'Send proposal',                  'Prepare and send advisory services proposal',                  'e0000000-0000-0000-0000-000000000003', '2026-04-22 09:00:00+03', FALSE),
  ('cc000000-0000-0000-0000-000000000003', 'meeting',   'Intro meeting',                  'Initial meeting to discuss renewable energy consulting needs',  'e0000000-0000-0000-0000-000000000010', '2026-04-18 15:00:00+03', FALSE),
  ('cc000000-0000-0000-0000-000000000004', 'meeting',   'Strategy workshop follow-up',    'Review outcomes from last week strategy session',               'e0000000-0000-0000-0000-000000000003', '2026-04-14 13:00:00+03', TRUE),
  ('cc000000-0000-0000-0000-000000000004', 'email',     'Contract renewal discussion',    'Discuss terms for FY2027 engagement renewal',                   'e0000000-0000-0000-0000-000000000004', '2026-04-25 10:00:00+03', FALSE);

-- CRM Notes
INSERT INTO crm_notes (contact_id, author_id, body, is_pinned) VALUES
  ('cc000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000003', 'Sarah is very responsive and prefers communication via email. Key decision maker for all tech-related investments.', TRUE),
  ('cc000000-0000-0000-0000-000000000002', 'e0000000-0000-0000-0000-000000000003', 'Tariq is evaluating multiple advisory firms. Needs a strong proposal by end of April. Budget range 50K-80K JOD.', TRUE),
  ('cc000000-0000-0000-0000-000000000003', 'e0000000-0000-0000-0000-000000000010', 'New lead from website inquiry. Interested in sustainability consulting and ESG framework development.', FALSE),
  ('cc000000-0000-0000-0000-000000000004', 'e0000000-0000-0000-0000-000000000003', 'Long-standing relationship. Karim appreciates detailed analytical work. Renewal expected for next fiscal year.', TRUE);

-- CRM Deals
INSERT INTO crm_deals (contact_id, title, value, stage, probability, owner_id, expected_close) VALUES
  ('cc000000-0000-0000-0000-000000000001', 'Tech Ventures - Digital Transformation',   45000.000, 'negotiation',    75, 'e0000000-0000-0000-0000-000000000003', '2026-05-30'),
  ('cc000000-0000-0000-0000-000000000002', 'Capital Fund - Advisory Retainer',          72000.000, 'proposal',       40, 'e0000000-0000-0000-0000-000000000003', '2026-06-15'),
  ('cc000000-0000-0000-0000-000000000003', 'Green Energy - ESG Consulting',             35000.000, 'qualification',  25, 'e0000000-0000-0000-0000-000000000010', '2026-07-01'),
  ('cc000000-0000-0000-0000-000000000004', 'Al Rifai - Strategy Engagement FY2027',     90000.000, 'negotiation',    85, 'e0000000-0000-0000-0000-000000000003', '2026-05-15');

-- ---------------------------------------------------------------------------
-- 15h. Clients & Invoices (4 invoices)
-- ---------------------------------------------------------------------------
INSERT INTO clients (id, name, email, phone, company, billing_address, city, payment_terms) VALUES
  ('c1000000-0000-0000-0000-000000000001', 'Tech Ventures JO',          'billing@techventures.jo',    '+962-6-500-0001', 'Tech Ventures JO',          'King Abdullah II St, Building 45, 3rd Floor', 'Amman', 30),
  ('c1000000-0000-0000-0000-000000000002', 'Capital Fund International','billing@capitalfund.com',    '+962-6-500-0002', 'Capital Fund International', 'Shmeisani, Al Sharif Nasser St, Tower 12',    'Amman', 45),
  ('c1000000-0000-0000-0000-000000000003', 'Green Energy Jordan',       'billing@greenenergyjo.com',  '+962-6-500-0003', 'Green Energy Jordan',        'Abdali Boulevard, Block C',                   'Amman', 30),
  ('c1000000-0000-0000-0000-000000000004', 'Al Rifai Holdings',         'billing@alrifai-holdings.com','+962-6-500-0004','Al Rifai Holdings',          'Zahran St, Al Rifai Tower',                   'Amman', 30)
ON CONFLICT DO NOTHING;

-- Link clients to CRM contacts
UPDATE clients SET crm_contact_id = 'cc000000-0000-0000-0000-000000000001' WHERE id = 'c1000000-0000-0000-0000-000000000001';
UPDATE clients SET crm_contact_id = 'cc000000-0000-0000-0000-000000000002' WHERE id = 'c1000000-0000-0000-0000-000000000002';
UPDATE clients SET crm_contact_id = 'cc000000-0000-0000-0000-000000000003' WHERE id = 'c1000000-0000-0000-0000-000000000003';
UPDATE clients SET crm_contact_id = 'cc000000-0000-0000-0000-000000000004' WHERE id = 'c1000000-0000-0000-0000-000000000004';

-- Invoice 1: Tech Ventures - Paid
INSERT INTO invoices (id, invoice_number, client_id, project_id, status, issue_date, due_date, subtotal, tax_rate, tax_amount, total, amount_paid, notes, created_by) VALUES
  ('ec000000-0000-0000-0000-000000000001', 'INV-2026-001', 'c1000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000001', 'paid', '2026-03-01', '2026-03-31', 12500.000, 16.00, 2000.000, 14500.000, 14500.000, 'Q1 2026 consulting services', 'e0000000-0000-0000-0000-000000000005');

INSERT INTO invoice_line_items (invoice_id, description, quantity, unit_price, amount, sort_order) VALUES
  ('ec000000-0000-0000-0000-000000000001', 'Strategic consulting - March 2026',    80, 100.000, 8000.000, 1),
  ('ec000000-0000-0000-0000-000000000001', 'Technical advisory hours',              30, 120.000, 3600.000, 2),
  ('ec000000-0000-0000-0000-000000000001', 'Project management overhead',            1, 900.000,  900.000, 3);

-- Invoice 2: Al Rifai - Sent (outstanding)
INSERT INTO invoices (id, invoice_number, client_id, status, issue_date, due_date, subtotal, tax_rate, tax_amount, total, amount_paid, notes, created_by) VALUES
  ('ec000000-0000-0000-0000-000000000002', 'INV-2026-002', 'c1000000-0000-0000-0000-000000000004', 'sent', '2026-04-01', '2026-04-30', 22500.000, 16.00, 3600.000, 26100.000, 0.000, 'Strategy engagement - Phase 1', 'e0000000-0000-0000-0000-000000000005');

INSERT INTO invoice_line_items (invoice_id, description, quantity, unit_price, amount, sort_order) VALUES
  ('ec000000-0000-0000-0000-000000000002', 'Strategy workshop facilitation',         3, 2500.000, 7500.000, 1),
  ('ec000000-0000-0000-0000-000000000002', 'Market research & analysis',             1, 8000.000, 8000.000, 2),
  ('ec000000-0000-0000-0000-000000000002', 'Stakeholder interviews (12 sessions)',  12,  500.000, 6000.000, 3),
  ('ec000000-0000-0000-0000-000000000002', 'Report preparation & documentation',     1, 1000.000, 1000.000, 4);

-- Invoice 3: Capital Fund - Overdue
INSERT INTO invoices (id, invoice_number, client_id, status, issue_date, due_date, subtotal, tax_rate, tax_amount, total, amount_paid, notes, created_by) VALUES
  ('ec000000-0000-0000-0000-000000000003', 'INV-2026-003', 'c1000000-0000-0000-0000-000000000002', 'overdue', '2026-02-15', '2026-03-15', 18000.000, 16.00, 2880.000, 20880.000, 0.000, 'Advisory services - February', 'e0000000-0000-0000-0000-000000000005');

INSERT INTO invoice_line_items (invoice_id, description, quantity, unit_price, amount, sort_order) VALUES
  ('ec000000-0000-0000-0000-000000000003', 'Investment portfolio advisory',         60, 200.000, 12000.000, 1),
  ('ec000000-0000-0000-0000-000000000003', 'Due diligence review',                   1, 4500.000, 4500.000, 2),
  ('ec000000-0000-0000-0000-000000000003', 'Travel & expenses',                      1, 1500.000, 1500.000, 3);

-- Invoice 4: Green Energy - Draft
INSERT INTO invoices (id, invoice_number, client_id, status, issue_date, due_date, subtotal, tax_rate, tax_amount, total, amount_paid, notes, created_by) VALUES
  ('ec000000-0000-0000-0000-000000000004', 'INV-2026-004', 'c1000000-0000-0000-0000-000000000003', 'draft', '2026-04-15', '2026-05-15', 8500.000, 16.00, 1360.000, 9860.000, 0.000, 'ESG framework initial assessment', 'e0000000-0000-0000-0000-000000000005');

INSERT INTO invoice_line_items (invoice_id, description, quantity, unit_price, amount, sort_order) VALUES
  ('ec000000-0000-0000-0000-000000000004', 'ESG gap analysis',                       1, 5000.000, 5000.000, 1),
  ('ec000000-0000-0000-0000-000000000004', 'Sustainability framework design',        1, 3500.000, 3500.000, 2);

-- Payment for Invoice 1
INSERT INTO payments (invoice_id, amount, payment_date, payment_method, reference, recorded_by) VALUES
  ('ec000000-0000-0000-0000-000000000001', 14500.000, '2026-03-28', 'bank_transfer', 'TRF-20260328-001', 'e0000000-0000-0000-0000-000000000005');

-- ---------------------------------------------------------------------------
-- 15i. Announcements
-- ---------------------------------------------------------------------------
INSERT INTO announcements (id, title, body, priority, author_id, is_pinned, published_at) VALUES
  ('a0000000-0000-0000-0000-000000000001',
   'Welcome to the MAGS Employee Portal',
   'We are excited to launch the new MAGS Employee Portal! This platform will serve as your central hub for HR requests, project management, timesheets, and more. Please take some time to explore the different modules and update your profile information. If you encounter any issues, please reach out to the IT team.',
   'high',
   'e0000000-0000-0000-0000-000000000001',
   TRUE,
   '2026-04-01 09:00:00+03'),

  ('a0000000-0000-0000-0000-000000000002',
   'Q2 2026 Goals & OKR Kickoff',
   'The Q2 planning cycle has officially begun. All department heads are requested to submit their quarterly OKRs by April 25th. We will hold a company-wide alignment meeting on April 28th at 10:00 AM. Please coordinate with your team leads to finalize objectives and key results.',
   'normal',
   'e0000000-0000-0000-0000-000000000003',
   FALSE,
   '2026-04-10 10:00:00+03'),

  ('a0000000-0000-0000-0000-000000000003',
   'New Health Insurance Policy Update',
   'Effective May 1st, 2026, we are upgrading our health insurance coverage. The new plan includes enhanced dental coverage, mental health support, and telemedicine services. HR will schedule one-on-one sessions to walk each employee through the changes. Please review the policy document shared in the Files section.',
   'high',
   'e0000000-0000-0000-0000-000000000005',
   TRUE,
   '2026-04-12 08:30:00+03'),

  ('a0000000-0000-0000-0000-000000000004',
   'Eid Al-Fitr Holiday Schedule',
   'Please note that the office will be closed from April 20th to April 23rd for Eid Al-Fitr. We wish everyone a blessed celebration. Regular business hours resume on April 24th. For urgent matters during the holiday, please contact your department head.',
   'urgent',
   'e0000000-0000-0000-0000-000000000001',
   TRUE,
   '2026-04-14 09:00:00+03'),

  ('a0000000-0000-0000-0000-000000000005',
   'ZLEND Platform - Beta Launch Milestone',
   'Congratulations to the tech team! The ZLEND platform has reached its beta milestone. We will begin internal testing next week. All team members interested in participating in the beta testing program should sign up through the Projects module.',
   'normal',
   'e0000000-0000-0000-0000-000000000002',
   FALSE,
   '2026-04-15 14:00:00+03'),

  ('a0000000-0000-0000-0000-000000000006',
   'Monthly Town Hall - April 2026',
   'This month''s town hall will be held on April 30th at 3:00 PM in the main conference room. Agenda includes: financial review by Mutaz, project updates from Hamzeh, and a tech roadmap presentation by Hasan. Remote employees can join via the Google Meet link that will be shared the day before.',
   'normal',
   'e0000000-0000-0000-0000-000000000003',
   FALSE,
   '2026-04-16 11:00:00+03');

-- ---------------------------------------------------------------------------
-- 15j. Sample file folders
-- ---------------------------------------------------------------------------
INSERT INTO files (id, name, type, parent_id, project_id, uploaded_by, is_shared) VALUES
  -- Root folders
  ('fe000000-0000-0000-0000-000000000001', 'Company Documents',  'folder', NULL, NULL, 'e0000000-0000-0000-0000-000000000001', TRUE),
  ('fe000000-0000-0000-0000-000000000002', 'HR Policies',        'folder', 'fe000000-0000-0000-0000-000000000001', NULL, 'e0000000-0000-0000-0000-000000000003', TRUE),
  ('fe000000-0000-0000-0000-000000000003', 'Templates',          'folder', 'fe000000-0000-0000-0000-000000000001', NULL, 'e0000000-0000-0000-0000-000000000005', TRUE),
  ('fe000000-0000-0000-0000-000000000004', 'MAGS Project Files', 'folder', NULL, 'b0000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000002', TRUE),
  ('fe000000-0000-0000-0000-000000000005', 'ZLEND Project Files','folder', NULL, 'b0000000-0000-0000-0000-000000000002', 'e0000000-0000-0000-0000-000000000002', TRUE),
  ('fe000000-0000-0000-0000-000000000006', 'BCG Project Files',  'folder', NULL, 'b0000000-0000-0000-0000-000000000003', 'e0000000-0000-0000-0000-000000000003', TRUE);

-- ---------------------------------------------------------------------------
-- 15k. Permissions catalogue
-- ---------------------------------------------------------------------------
INSERT INTO permissions (code, module, description) VALUES
  -- HR
  ('hr.employees.read',       'hr', 'View employee directory'),
  ('hr.employees.write',      'hr', 'Create and edit employee records'),
  ('hr.leave.read',           'hr', 'View leave requests'),
  ('hr.leave.write',          'hr', 'Create leave requests'),
  ('hr.leave.approve',        'hr', 'Approve/reject leave requests'),
  ('hr.timesheets.read',      'hr', 'View timesheets'),
  ('hr.timesheets.write',     'hr', 'Submit timesheets'),
  ('hr.timesheets.approve',   'hr', 'Approve timesheets'),
  -- Projects
  ('projects.read',           'projects', 'View projects'),
  ('projects.write',          'projects', 'Create and manage projects'),
  ('projects.kanban.write',   'projects', 'Manage kanban cards'),
  -- CRM
  ('crm.contacts.read',       'crm', 'View CRM contacts'),
  ('crm.contacts.write',      'crm', 'Create and edit contacts'),
  ('crm.deals.read',          'crm', 'View deals/pipeline'),
  ('crm.deals.write',         'crm', 'Manage deals'),
  -- Billing
  ('billing.invoices.read',   'billing', 'View invoices'),
  ('billing.invoices.write',  'billing', 'Create and edit invoices'),
  ('billing.payments.write',  'billing', 'Record payments'),
  -- Finance
  ('finance.payroll.read',    'finance', 'View payroll'),
  ('finance.payroll.write',   'finance', 'Process payroll'),
  ('finance.expenses.read',   'finance', 'View expenses'),
  ('finance.expenses.write',  'finance', 'Submit expenses'),
  ('finance.expenses.approve','finance', 'Approve expenses'),
  ('finance.commissions.read','finance', 'View commissions'),
  ('finance.commissions.write','finance','Manage commissions'),
  -- Announcements
  ('announcements.read',      'announcements', 'View announcements'),
  ('announcements.write',     'announcements', 'Create announcements'),
  -- Files
  ('files.read',              'files', 'View and download files'),
  ('files.write',             'files', 'Upload and manage files'),
  -- Admin
  ('admin.users.read',        'admin', 'View user accounts'),
  ('admin.users.write',       'admin', 'Manage user accounts'),
  ('admin.roles.read',        'admin', 'View roles'),
  ('admin.roles.write',       'admin', 'Manage roles and permissions'),
  ('admin.audit.read',        'admin', 'View audit log'),
  ('admin.settings.write',    'admin', 'Manage system settings')
ON CONFLICT (code) DO NOTHING;

-- ===========================================================================
-- 16. SUPABASE STORAGE BUCKETS (run separately if using Supabase Dashboard)
-- ===========================================================================
-- These statements create storage buckets. They may need to be run via the
-- Supabase Dashboard or supabase CLI if the storage schema is not accessible.

-- INSERT INTO storage.buckets (id, name, public) VALUES
--   ('avatars', 'avatars', TRUE),
--   ('files', 'files', FALSE),
--   ('receipts', 'receipts', FALSE),
--   ('invoices', 'invoices', FALSE);

-- ===========================================================================
-- DONE
-- ===========================================================================
-- Schema version: 1.0.0
-- Last updated: 2026-04-17
-- Total tables: 30
-- Total views: 3
-- Total indexes: 50+
-- RLS: Enabled on all tables with basic policies
-- ===========================================================================

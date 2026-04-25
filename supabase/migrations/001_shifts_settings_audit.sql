-- ===========================================================================
-- Migration 001: shifts, company/app settings, audit triggers, finance RPC
-- Run AFTER schema.sql
-- ===========================================================================

-- ---------------------------------------------------------------------------
-- 0. SCHEMA FIXES (projects parent_id + nullable code)
-- ---------------------------------------------------------------------------
ALTER TABLE projects ADD COLUMN IF NOT EXISTS parent_id UUID REFERENCES projects(id) ON DELETE CASCADE;
CREATE INDEX IF NOT EXISTS idx_projects_parent_id ON projects(parent_id);
ALTER TABLE projects ALTER COLUMN code DROP NOT NULL;

-- Auto-generate project code from name if not provided
CREATE OR REPLACE FUNCTION auto_project_code()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.code IS NULL OR NEW.code = '' THEN
    NEW.code := UPPER(LEFT(REGEXP_REPLACE(NEW.name, '[^a-zA-Z0-9]', '', 'g'), 8))
             || '-' || SUBSTRING(NEW.id::TEXT, 1, 4);
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS projects_auto_code ON projects;
CREATE TRIGGER projects_auto_code BEFORE INSERT ON projects
  FOR EACH ROW EXECUTE FUNCTION auto_project_code();

-- Seed default kanban columns when a project is created
CREATE OR REPLACE FUNCTION seed_kanban_columns()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO kanban_columns (project_id, name, position, color) VALUES
    (NEW.id, 'Backlog',     0, '#94a3b8'),
    (NEW.id, 'In Progress', 1, '#3b82f6'),
    (NEW.id, 'Review',      2, '#f59e0b'),
    (NEW.id, 'Done',        3, '#10b981');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS projects_seed_columns ON projects;
CREATE TRIGGER projects_seed_columns AFTER INSERT ON projects
  FOR EACH ROW
  WHEN (NEW.parent_id IS NULL)
  EXECUTE FUNCTION seed_kanban_columns();

-- ---------------------------------------------------------------------------
-- 1. SHIFTS
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS shifts (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name        TEXT NOT NULL,
  start_time  TIME NOT NULL,
  end_time    TIME NOT NULL,
  color       TEXT DEFAULT '#6366f1',
  is_default  BOOLEAN NOT NULL DEFAULT FALSE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER shifts_updated_at BEFORE UPDATE ON shifts
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE IF NOT EXISTS employee_shifts (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id  UUID NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  shift_id     UUID REFERENCES shifts(id) ON DELETE SET NULL,
  shift_date   DATE NOT NULL,
  custom_start TIME,
  custom_end   TIME,
  notes        TEXT,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(employee_id, shift_date)
);

CREATE INDEX IF NOT EXISTS idx_employee_shifts_employee ON employee_shifts(employee_id);
CREATE INDEX IF NOT EXISTS idx_employee_shifts_date     ON employee_shifts(shift_date);

CREATE TRIGGER employee_shifts_updated_at BEFORE UPDATE ON employee_shifts
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Seed default shifts (idempotent)
INSERT INTO shifts (name, start_time, end_time, is_default, color) VALUES
  ('Morning', '08:00', '16:00', TRUE,  '#10b981'),
  ('Evening', '14:00', '22:00', FALSE, '#f59e0b'),
  ('Night',   '22:00', '06:00', FALSE, '#6366f1')
ON CONFLICT DO NOTHING;

-- ---------------------------------------------------------------------------
-- 2. SETTINGS
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS company_settings (
  id              INT PRIMARY KEY DEFAULT 1 CHECK (id = 1),  -- singleton
  name            TEXT NOT NULL DEFAULT 'MAGS Group',
  legal_name      TEXT,
  tax_id          TEXT,
  logo_url        TEXT,
  address_line1   TEXT,
  address_line2   TEXT,
  city            TEXT,
  country         TEXT DEFAULT 'Jordan',
  phone           TEXT,
  email           TEXT,
  website         TEXT,
  currency        TEXT NOT NULL DEFAULT 'JOD',
  work_day_start  TIME NOT NULL DEFAULT '09:00',
  work_day_end    TIME NOT NULL DEFAULT '17:00',
  work_days       INT[] NOT NULL DEFAULT ARRAY[0,1,2,3,4],  -- Sun=0..Sat=6
  metadata        JSONB NOT NULL DEFAULT '{}'::JSONB,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER company_settings_updated_at BEFORE UPDATE ON company_settings
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

INSERT INTO company_settings (id) VALUES (1) ON CONFLICT DO NOTHING;

CREATE TABLE IF NOT EXISTS app_settings (
  key         TEXT PRIMARY KEY,
  value       JSONB NOT NULL,
  description TEXT,
  updated_by  UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER app_settings_updated_at BEFORE UPDATE ON app_settings
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

INSERT INTO app_settings (key, value, description) VALUES
  ('require_2fa',          'false'::jsonb, 'Require two-factor auth for all users'),
  ('allow_self_signup',    'false'::jsonb, 'Allow users to sign themselves up without an admin invite'),
  ('notify_on_new_invoice','true'::jsonb,  'Send a notification when a new invoice is created')
ON CONFLICT DO NOTHING;

-- ---------------------------------------------------------------------------
-- 3. AUDIT TRIGGERS
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION log_audit_event()
RETURNS TRIGGER AS $$
DECLARE
  v_action audit_action;
  v_old    JSONB;
  v_new    JSONB;
  v_id     UUID;
BEGIN
  IF TG_OP = 'INSERT' THEN
    v_action := 'create';
    v_new    := to_jsonb(NEW);
    v_id     := NEW.id;
  ELSIF TG_OP = 'UPDATE' THEN
    v_action := 'update';
    v_old    := to_jsonb(OLD);
    v_new    := to_jsonb(NEW);
    v_id     := NEW.id;
  ELSIF TG_OP = 'DELETE' THEN
    v_action := 'delete';
    v_old    := to_jsonb(OLD);
    v_id     := OLD.id;
  END IF;

  INSERT INTO audit_log (user_id, action, table_name, record_id, old_data, new_data)
  VALUES (auth.uid(), v_action, TG_TABLE_NAME, v_id, v_old, v_new);

  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DO $$
DECLARE
  tbl TEXT;
  tbls TEXT[] := ARRAY['employees','invoices','expenses','leave_requests','payroll_runs'];
BEGIN
  FOREACH tbl IN ARRAY tbls LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS %I ON %I', tbl || '_audit', tbl);
    EXECUTE format(
      'CREATE TRIGGER %I AFTER INSERT OR UPDATE OR DELETE ON %I FOR EACH ROW EXECUTE FUNCTION log_audit_event()',
      tbl || '_audit', tbl
    );
  END LOOP;
END $$;

-- ---------------------------------------------------------------------------
-- 3b. ATTENDANCE LOGS (clock in/out for timesheet page)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS attendance_logs (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id   UUID NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  clock_in      TIMESTAMPTZ NOT NULL,
  clock_out     TIMESTAMPTZ,
  break_minutes INT NOT NULL DEFAULT 0,
  shift_label   TEXT,
  status        TEXT CHECK (status IN ('on_time','late','absent')) DEFAULT 'on_time',
  notes         TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_attendance_employee  ON attendance_logs(employee_id);
CREATE INDEX IF NOT EXISTS idx_attendance_clock_in  ON attendance_logs(clock_in DESC);

CREATE TRIGGER attendance_logs_updated_at BEFORE UPDATE ON attendance_logs
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

ALTER TABLE attendance_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS attendance_select_self ON attendance_logs;
CREATE POLICY attendance_select_self ON attendance_logs
  FOR SELECT TO authenticated
  USING (employee_id = current_employee_id() OR is_admin());

DROP POLICY IF EXISTS attendance_insert_self ON attendance_logs;
CREATE POLICY attendance_insert_self ON attendance_logs
  FOR INSERT TO authenticated
  WITH CHECK (employee_id = current_employee_id() OR is_admin());

DROP POLICY IF EXISTS attendance_update_self ON attendance_logs;
CREATE POLICY attendance_update_self ON attendance_logs
  FOR UPDATE TO authenticated
  USING (employee_id = current_employee_id() OR is_admin())
  WITH CHECK (employee_id = current_employee_id() OR is_admin());

-- ---------------------------------------------------------------------------
-- 4. RLS ON NEW TABLES
-- ---------------------------------------------------------------------------
ALTER TABLE shifts            ENABLE ROW LEVEL SECURITY;
ALTER TABLE employee_shifts   ENABLE ROW LEVEL SECURITY;
ALTER TABLE company_settings  ENABLE ROW LEVEL SECURITY;
ALTER TABLE app_settings      ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
  tbl TEXT;
  tbls TEXT[] := ARRAY['shifts','employee_shifts','company_settings','app_settings'];
BEGIN
  FOREACH tbl IN ARRAY tbls LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I', tbl || '_select_authenticated', tbl);
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I', tbl || '_insert_admin', tbl);
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I', tbl || '_update_admin', tbl);
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I', tbl || '_delete_admin', tbl);

    EXECUTE format(
      'CREATE POLICY %I ON %I FOR SELECT TO authenticated USING (true)',
      tbl || '_select_authenticated', tbl
    );
    EXECUTE format(
      'CREATE POLICY %I ON %I FOR INSERT TO authenticated WITH CHECK (is_admin())',
      tbl || '_insert_admin', tbl
    );
    EXECUTE format(
      'CREATE POLICY %I ON %I FOR UPDATE TO authenticated USING (is_admin()) WITH CHECK (is_admin())',
      tbl || '_update_admin', tbl
    );
    EXECUTE format(
      'CREATE POLICY %I ON %I FOR DELETE TO authenticated USING (is_admin())',
      tbl || '_delete_admin', tbl
    );
  END LOOP;
END $$;

-- ---------------------------------------------------------------------------
-- 5. FINANCE AGGREGATION RPC
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION get_finance_monthly(p_year INT)
RETURNS TABLE (
  month     INT,
  revenue   NUMERIC,
  expenses  NUMERIC,
  payroll   NUMERIC
) AS $$
  WITH months AS (
    SELECT generate_series(1,12) AS m
  ),
  rev AS (
    SELECT EXTRACT(MONTH FROM issue_date)::INT AS m,
           COALESCE(SUM(total), 0)             AS amount
    FROM invoices
    WHERE status = 'paid'
      AND EXTRACT(YEAR FROM issue_date) = p_year
    GROUP BY 1
  ),
  exp AS (
    SELECT EXTRACT(MONTH FROM expense_date)::INT AS m,
           COALESCE(SUM(amount), 0)              AS amount
    FROM expenses
    WHERE status IN ('approved','reimbursed')
      AND EXTRACT(YEAR FROM expense_date) = p_year
    GROUP BY 1
  ),
  pay AS (
    SELECT EXTRACT(MONTH FROM period_end)::INT AS m,
           COALESCE(SUM(net_pay), 0)           AS amount
    FROM payroll_items pi
    JOIN payroll_runs pr ON pr.id = pi.payroll_run_id
    WHERE pr.status = 'completed'
      AND EXTRACT(YEAR FROM pr.period_end) = p_year
    GROUP BY 1
  )
  SELECT months.m,
         COALESCE(rev.amount, 0),
         COALESCE(exp.amount, 0),
         COALESCE(pay.amount, 0)
  FROM months
  LEFT JOIN rev ON rev.m = months.m
  LEFT JOIN exp ON exp.m = months.m
  LEFT JOIN pay ON pay.m = months.m
  ORDER BY months.m;
$$ LANGUAGE sql STABLE SECURITY DEFINER;

-- ---------------------------------------------------------------------------
-- 6. ORG CHART RPC (recursive manager tree)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION get_org_tree()
RETURNS TABLE (
  id           UUID,
  first_name   TEXT,
  last_name    TEXT,
  job_title    TEXT,
  avatar_url   TEXT,
  manager_id   UUID,
  depth        INT,
  department   TEXT
) AS $$
  WITH RECURSIVE tree AS (
    SELECT e.id, e.first_name, e.last_name, e.job_title, e.avatar_url,
           e.manager_id, 0 AS depth,
           d.name AS department
    FROM employees e
    LEFT JOIN departments d ON d.id = e.department_id
    WHERE e.manager_id IS NULL AND e.status = 'active'
    UNION ALL
    SELECT e.id, e.first_name, e.last_name, e.job_title, e.avatar_url,
           e.manager_id, tree.depth + 1,
           d.name
    FROM employees e
    LEFT JOIN departments d ON d.id = e.department_id
    JOIN tree ON tree.id = e.manager_id
    WHERE e.status = 'active'
  )
  SELECT * FROM tree;
$$ LANGUAGE sql STABLE SECURITY DEFINER;

-- =====================================================================
-- HR Management System — Phase 9: Notifications + cron + per-event triggers
-- =====================================================================
-- Adds:
--   - fn_notify(recipient, type, title, message, link)             helper
--   - fn_notify_admins(...)                                        broadcast helper
--   - Per-event triggers:
--       * issue assigned       -> notify assignee
--       * issue note (visible) -> notify reporter
--       * document sent        -> notify employee
--       * onboarding item assigned -> notify responsible
--       * compliance auto-flag -> notify all admins
--   - pg_cron daily job that:
--       * fires expiry warnings for contracts (30/14/7/1d) + documents (30/14/7/1d)
--       * auto-expires past-due contracts (status='expired' if active and end_date < now)
--       * auto-expires past-due documents (status='expired' if signed and expiry_date < now)
--
-- Idempotent: drop & recreate triggers + cron jobs on every run.
-- =====================================================================

BEGIN;

-- pg_cron is preinstalled on Supabase. Surface it in the extensions schema.
CREATE EXTENSION IF NOT EXISTS pg_cron WITH SCHEMA extensions;

-- ---------------------------------------------------------------------
-- 1. NOTIFY HELPERS
-- ---------------------------------------------------------------------

CREATE OR REPLACE FUNCTION fn_notify(
  p_recipient UUID,
  p_type      TEXT,
  p_title     TEXT,
  p_message   TEXT,
  p_link      TEXT DEFAULT NULL
) RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  IF p_recipient IS NULL THEN RETURN; END IF;
  INSERT INTO notifications (recipient_id, type, title, message, link, is_read)
  VALUES (p_recipient, p_type, p_title, p_message, p_link, false);
END;
$$;

CREATE OR REPLACE FUNCTION fn_notify_admins(
  p_type    TEXT,
  p_title   TEXT,
  p_message TEXT,
  p_link    TEXT DEFAULT NULL
) RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE r RECORD;
BEGIN
  FOR r IN SELECT id FROM employees WHERE role = 'admin' AND status = 'active' LOOP
    PERFORM fn_notify(r.id, p_type, p_title, p_message, p_link);
  END LOOP;
END;
$$;

-- ---------------------------------------------------------------------
-- 2. PER-EVENT TRIGGERS
-- ---------------------------------------------------------------------

-- 2a. Issue assignment -> notify assignee
CREATE OR REPLACE FUNCTION fn_issue_after_assign() RETURNS TRIGGER
LANGUAGE plpgsql AS $$
DECLARE v_emp RECORD;
BEGIN
  IF NEW.assigned_to IS NULL THEN RETURN NEW; END IF;
  IF TG_OP = 'UPDATE' AND OLD.assigned_to IS NOT DISTINCT FROM NEW.assigned_to THEN
    RETURN NEW;
  END IF;

  SELECT first_name, last_name INTO v_emp
    FROM employees
    WHERE id = COALESCE(NEW.employee_id, NEW.assigned_to);

  PERFORM fn_notify(
    NEW.assigned_to,
    'issue_assigned',
    'New issue assigned to you',
    COALESCE(NEW.subject, 'Untitled') || ' · ' || NEW.priority || ' priority',
    '/hr/issues/' || NEW.id::text
  );

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_issue_assign_notify ON issues;
CREATE TRIGGER trg_issue_assign_notify
  AFTER INSERT OR UPDATE OF assigned_to ON issues
  FOR EACH ROW EXECUTE FUNCTION fn_issue_after_assign();

-- 2b. Visible issue note -> notify reporter (and the affected employee if different)
CREATE OR REPLACE FUNCTION fn_issue_note_after_insert() RETURNS TRIGGER
LANGUAGE plpgsql AS $$
DECLARE
  v_issue RECORD;
BEGIN
  IF NEW.visible_to_employee IS NOT TRUE THEN RETURN NEW; END IF;

  SELECT subject, reported_by, employee_id INTO v_issue
    FROM issues WHERE id = NEW.issue_id;

  IF v_issue.reported_by IS NOT NULL AND v_issue.reported_by <> NEW.author_id THEN
    PERFORM fn_notify(
      v_issue.reported_by,
      'issue_note',
      'New note on your issue',
      COALESCE(v_issue.subject, '(no subject)'),
      '/hr/issues/' || NEW.issue_id::text
    );
  END IF;

  IF v_issue.employee_id IS NOT NULL
     AND v_issue.employee_id <> COALESCE(v_issue.reported_by, '00000000-0000-0000-0000-000000000000'::uuid)
     AND v_issue.employee_id <> NEW.author_id THEN
    PERFORM fn_notify(
      v_issue.employee_id,
      'issue_note',
      'New note on an issue involving you',
      COALESCE(v_issue.subject, '(no subject)'),
      '/hr/issues/' || NEW.issue_id::text
    );
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_issue_note_notify ON issue_notes;
CREATE TRIGGER trg_issue_note_notify
  AFTER INSERT ON issue_notes
  FOR EACH ROW EXECUTE FUNCTION fn_issue_note_after_insert();

-- 2c. Compliance auto-flag -> notify all admins
CREATE OR REPLACE FUNCTION fn_issue_compliance_notify() RETURNS TRIGGER
LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.issue_type = 'compliance_violation'
     AND NEW.entity IN ('zlend','bsds','juva') THEN
    PERFORM fn_notify_admins(
      'compliance_alert',
      'Compliance violation reported',
      COALESCE(NEW.subject, 'Untitled') || ' · ' || NEW.entity,
      '/hr/issues/' || NEW.id::text
    );
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_issue_compliance_notify ON issues;
CREATE TRIGGER trg_issue_compliance_notify
  AFTER INSERT ON issues
  FOR EACH ROW EXECUTE FUNCTION fn_issue_compliance_notify();

-- 2d. Document sent (status flips not_sent -> sent) -> notify employee
CREATE OR REPLACE FUNCTION fn_document_after_send() RETURNS TRIGGER
LANGUAGE plpgsql AS $$
DECLARE v_emp RECORD;
BEGIN
  IF TG_OP = 'UPDATE'
     AND NEW.status = 'sent'
     AND (OLD.status IS DISTINCT FROM NEW.status) THEN

    SELECT user_id INTO v_emp FROM employees WHERE id = NEW.employee_id;

    PERFORM fn_notify(
      NEW.employee_id,
      'document_sent',
      'Action required: sign document',
      NEW.document_name,
      '/hr/documents/' || NEW.id::text
    );
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_document_send_notify ON employee_documents;
CREATE TRIGGER trg_document_send_notify
  AFTER UPDATE OF status ON employee_documents
  FOR EACH ROW EXECUTE FUNCTION fn_document_after_send();

-- 2e. Onboarding item assignment -> notify responsible
CREATE OR REPLACE FUNCTION fn_onboarding_item_after_assign() RETURNS TRIGGER
LANGUAGE plpgsql AS $$
DECLARE v_emp RECORD;
BEGIN
  IF NEW.responsible_employee_id IS NULL THEN RETURN NEW; END IF;
  IF TG_OP = 'UPDATE'
     AND OLD.responsible_employee_id IS NOT DISTINCT FROM NEW.responsible_employee_id THEN
    RETURN NEW;
  END IF;

  SELECT o.employee_id, e.first_name, e.last_name
    INTO v_emp
    FROM onboardings o JOIN employees e ON e.id = o.employee_id
    WHERE o.id = NEW.onboarding_id;

  PERFORM fn_notify(
    NEW.responsible_employee_id,
    'onboarding_assigned',
    'Onboarding task assigned to you',
    NEW.item_name || ' for ' || COALESCE(v_emp.first_name || ' ' || v_emp.last_name, 'a new hire'),
    '/hr/onboardings/' || NEW.onboarding_id::text
  );
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_onboarding_item_assign_notify ON onboarding_items;
CREATE TRIGGER trg_onboarding_item_assign_notify
  AFTER INSERT OR UPDATE OF responsible_employee_id ON onboarding_items
  FOR EACH ROW EXECUTE FUNCTION fn_onboarding_item_after_assign();

-- ---------------------------------------------------------------------
-- 3. DAILY HOUSEKEEPING — expiry warnings + auto-expire
-- ---------------------------------------------------------------------

CREATE OR REPLACE FUNCTION fn_daily_hr_housekeeping() RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  r       RECORD;
  v_days  INT;
  v_label TEXT;
BEGIN
  -- ---- 3a. Contract expiry warnings (30, 14, 7, 1 days out) ----
  FOR r IN
    SELECT c.id, c.title, c.contract_type, c.end_date, c.employee_id, c.entity,
           e.user_id, e.manager_id,
           (c.end_date - CURRENT_DATE) AS days_left
    FROM contracts c
    JOIN employees e ON e.id = c.employee_id
    WHERE c.status = 'active'
      AND c.end_date IS NOT NULL
      AND (c.end_date - CURRENT_DATE) IN (30, 14, 7, 1)
  LOOP
    v_days := r.days_left;
    v_label := CASE WHEN v_days = 1 THEN '1 day' ELSE v_days::text || ' days' END;

    -- Notify all admins so HR can act.
    PERFORM fn_notify_admins(
      'contract_expiring',
      'Contract expires in ' || v_label,
      COALESCE(r.title, r.contract_type) || ' · ends ' || r.end_date::text,
      '/hr/contracts/' || r.id::text
    );

    -- Notify the manager if one is set.
    IF r.manager_id IS NOT NULL THEN
      PERFORM fn_notify(
        r.manager_id,
        'contract_expiring',
        'A contract on your team expires in ' || v_label,
        COALESCE(r.title, r.contract_type),
        '/hr/contracts/' || r.id::text
      );
    END IF;
  END LOOP;

  -- ---- 3b. Auto-expire contracts where end_date < today ----
  UPDATE contracts
     SET status = 'expired'
   WHERE status = 'active'
     AND end_date IS NOT NULL
     AND end_date < CURRENT_DATE;

  -- ---- 3c. Document expiry warnings ----
  FOR r IN
    SELECT d.id, d.document_name, d.document_type, d.expiry_date,
           d.employee_id, e.manager_id,
           (d.expiry_date - CURRENT_DATE) AS days_left
    FROM employee_documents d
    JOIN employees e ON e.id = d.employee_id
    WHERE d.status = 'signed'
      AND d.expiry_date IS NOT NULL
      AND (d.expiry_date - CURRENT_DATE) IN (30, 14, 7, 1)
  LOOP
    v_days := r.days_left;
    v_label := CASE WHEN v_days = 1 THEN '1 day' ELSE v_days::text || ' days' END;

    -- Tell the employee they need to re-sign.
    PERFORM fn_notify(
      r.employee_id,
      'document_expiring',
      'Document expires in ' || v_label,
      r.document_name || ' will need re-signing.',
      '/hr/documents/' || r.id::text
    );

    -- Tell HR.
    PERFORM fn_notify_admins(
      'document_expiring',
      'A document expires in ' || v_label,
      r.document_name,
      '/hr/documents/' || r.id::text
    );
  END LOOP;

  -- ---- 3d. Auto-expire signed documents past expiry_date ----
  UPDATE employee_documents
     SET status = 'expired'
   WHERE status = 'signed'
     AND expiry_date IS NOT NULL
     AND expiry_date < CURRENT_DATE;

  -- ---- 3e. Onboarding overdue (target_completion_date < today, still in_progress) ----
  FOR r IN
    SELECT o.id, o.employee_id, o.target_completion_date,
           e.manager_id, e.first_name, e.last_name
    FROM onboardings o
    JOIN employees e ON e.id = o.employee_id
    WHERE o.status = 'in_progress'
      AND o.target_completion_date IS NOT NULL
      AND o.target_completion_date < CURRENT_DATE
      AND o.target_completion_date >= CURRENT_DATE - INTERVAL '7 days'  -- only nag once a week
  LOOP
    PERFORM fn_notify_admins(
      'onboarding_overdue',
      'Onboarding overdue',
      COALESCE(r.first_name || ' ' || r.last_name, 'A new hire')
        || ' was due ' || r.target_completion_date::text,
      '/hr/onboardings/' || r.id::text
    );
    IF r.manager_id IS NOT NULL THEN
      PERFORM fn_notify(
        r.manager_id,
        'onboarding_overdue',
        'Direct report onboarding overdue',
        COALESCE(r.first_name || ' ' || r.last_name, 'A new hire'),
        '/hr/onboardings/' || r.id::text
      );
    END IF;
  END LOOP;

  -- ---- 3f. Clearance stalled (>14 days in_progress) ----
  FOR r IN
    SELECT c.id, c.employee_id, c.initiated_date,
           e.first_name, e.last_name
    FROM clearances c
    JOIN employees e ON e.id = c.employee_id
    WHERE c.status = 'in_progress'
      AND c.initiated_date < (now() - INTERVAL '14 days')
      AND c.initiated_date >= (now() - INTERVAL '21 days')  -- one nag per week
  LOOP
    PERFORM fn_notify_admins(
      'clearance_stalled',
      'Clearance over 14 days',
      COALESCE(r.first_name || ' ' || r.last_name, 'Employee') || ' — clearance still open.',
      '/hr/clearances/' || r.id::text
    );
  END LOOP;
END;
$$;

-- ---------------------------------------------------------------------
-- 4. SCHEDULE THE DAILY JOB (08:00 Asia/Amman = 06:00 UTC standard, 05:00 DST)
-- pg_cron uses UTC; pick 06:00 UTC as a safe morning slot for Jordan.
-- ---------------------------------------------------------------------

DO $$
BEGIN
  -- Cleanup any prior schedule with this job name.
  PERFORM cron.unschedule('mags_hr_daily_housekeeping')
  WHERE EXISTS (
    SELECT 1 FROM cron.job WHERE jobname = 'mags_hr_daily_housekeeping'
  );
EXCEPTION WHEN undefined_function THEN
  -- pg_cron not installed in this environment; skip silently.
  RAISE NOTICE 'pg_cron not available — skipping schedule.';
  RETURN;
END $$;

DO $$
BEGIN
  PERFORM cron.schedule(
    'mags_hr_daily_housekeeping',
    '0 6 * * *',
    $cron$ SELECT public.fn_daily_hr_housekeeping() $cron$
  );
EXCEPTION WHEN undefined_function THEN
  RAISE NOTICE 'pg_cron not available — schedule skipped.';
END $$;

COMMIT;

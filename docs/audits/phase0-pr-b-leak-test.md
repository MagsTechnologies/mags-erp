# Phase 0 PR-B — RLS stopgap manual leak-test checklist

**Migration under test:** `supabase/migrations/009_rls_baseline_stopgap.sql`
**Audit reference:** [docs/audits/phase0-baseline.md](./phase0-baseline.md) §4 + §12
**Replaces:** the `using (true)` SELECT policies on 30 baseline tables + 4 mig 001 tables.
**Does not replace:** RBAC tables, entity scoping, pgTAP harness — those are PR-C through PR-G.

This checklist exists because the pgTAP harness does not yet exist (Phase 0 task §5.2 #7). Until it does, every RLS PR ships with a manual leak test that walks the same scenarios pgTAP will eventually automate. **Run every step before requesting review.** A failure on any row blocks the merge.

## Setup

You need three test users in the Supabase project the migration was applied to:

| Test user | `profiles.is_admin` | `employees` row | Notes |
|---|---|---|---|
| `super@magstest` | `TRUE` | linked | Stand-in for `tech@mags-group.com`. Should see everything. |
| `mgr@magstest` | `FALSE` | linked, with reports | Plays the manager tier (mig 003 `employees_role_select` covers them). |
| `emp@magstest` | `FALSE` | linked, no reports | Plays the rank-and-file employee tier. |

For each scenario below, sign in as the named user (use the Supabase JS client with `signInWithPassword`, or the app's login screen) and run the listed query in the SQL editor *or* via the app UI. Record actual row count vs. expected.

## Self-service (must still work)

| # | Acting as | Query | Expected |
|---|---|---|---|
| S1 | `emp@magstest` | `SELECT * FROM leave_requests WHERE employee_id = current_employee_id();` | own rows only, > 0 |
| S2 | `emp@magstest` | `SELECT * FROM timesheets WHERE employee_id = current_employee_id();` | own rows only |
| S3 | `emp@magstest` | `SELECT * FROM timesheet_entries te JOIN timesheets t ON te.timesheet_id = t.id WHERE t.employee_id = current_employee_id();` | own entries only |
| S4 | `emp@magstest` | `SELECT * FROM expenses WHERE employee_id = current_employee_id();` | own expenses |
| S5 | `emp@magstest` | `SELECT * FROM payroll_items WHERE employee_id = current_employee_id();` | own pay slips |
| S6 | `emp@magstest` | `SELECT * FROM commissions WHERE employee_id = current_employee_id();` | own commissions |
| S7 | `emp@magstest` | `SELECT * FROM employee_shifts WHERE employee_id = current_employee_id();` | own assignments |
| S8 | `emp@magstest` | `SELECT * FROM announcement_reads WHERE employee_id = current_employee_id();` | own reads |
| S9 | `emp@magstest` | Open the directory page in the app. | departments + employees still load (mig 003 tier policy active). |
| S10 | `emp@magstest` | Open the announcements page. | announcements list loads. |

## Cross-employee leaks (must be blocked)

For each, expect **0 rows** and no error.

| # | Acting as | Query | Why this matters |
|---|---|---|---|
| L1 | `emp@magstest` | `SELECT * FROM payroll_items WHERE employee_id <> current_employee_id();` | Audit §11 P0 — every salary leaked. |
| L2 | `emp@magstest` | `SELECT * FROM expenses WHERE employee_id <> current_employee_id();` | Other people's reimbursements. |
| L3 | `emp@magstest` | `SELECT * FROM commissions WHERE employee_id <> current_employee_id();` | Other people's bonuses. |
| L4 | `emp@magstest` | `SELECT * FROM leave_requests WHERE employee_id <> current_employee_id();` | Health-adjacent PII. |
| L5 | `emp@magstest` | `SELECT * FROM leave_balances WHERE employee_id <> current_employee_id();` | Other people's balances. |
| L6 | `emp@magstest` | `SELECT * FROM timesheets WHERE employee_id <> current_employee_id();` | Other people's hours. |
| L7 | `emp@magstest` | `SELECT * FROM employee_shifts WHERE employee_id <> current_employee_id();` | Other people's schedules. |
| L8 | `emp@magstest` | `SELECT * FROM payroll_runs;` | Pay-run metadata is finance-only. |

## Billing / Finance lockdown (admin-only)

| # | Acting as | Query | Expected |
|---|---|---|---|
| F1 | `emp@magstest` | `SELECT * FROM clients;` | 0 rows |
| F2 | `emp@magstest` | `SELECT * FROM invoices;` | 0 rows |
| F3 | `emp@magstest` | `SELECT * FROM invoice_line_items;` | 0 rows |
| F4 | `emp@magstest` | `SELECT * FROM payments;` | 0 rows |
| F5 | `mgr@magstest` | Same four queries above. | 0 rows (managers are not finance — explicit choice; widens in PR-D once `finance_associate` permission exists). |
| F6 | `super@magstest` | Same four queries above. | All rows visible. |

## CRM owner-scoped

Set up: `crm_contacts.owner_id`, `crm_deals.owner_id`, `crm_notes.author_id`, `crm_activities.performed_by` all reference `employees.id`. Pick one record where `owner_id = emp@magstest.employee_id` and one where it's some other employee.

| # | Acting as | Query | Expected |
|---|---|---|---|
| C1 | `emp@magstest` | `SELECT * FROM crm_contacts WHERE owner_id = current_employee_id();` | own-owned contacts only |
| C2 | `emp@magstest` | `SELECT * FROM crm_contacts WHERE owner_id <> current_employee_id();` | 0 rows |
| C3 | `emp@magstest` | `SELECT * FROM crm_deals WHERE owner_id <> current_employee_id();` | 0 rows |
| C4 | `emp@magstest` | `SELECT * FROM crm_notes WHERE author_id <> current_employee_id() AND contact_id NOT IN (SELECT id FROM crm_contacts WHERE owner_id = current_employee_id());` | 0 rows |
| C5 | `super@magstest` | `SELECT count(*) FROM crm_deals;` | full count |

## Project membership

Set up: `emp@magstest` is a member of project A but not project B.

| # | Acting as | Query | Expected |
|---|---|---|---|
| P1 | `emp@magstest` | `SELECT * FROM projects WHERE id = '<project A id>';` | 1 row |
| P2 | `emp@magstest` | `SELECT * FROM projects WHERE id = '<project B id>';` | 0 rows |
| P3 | `emp@magstest` | `SELECT * FROM kanban_cards WHERE project_id = '<project B id>';` | 0 rows |
| P4 | `emp@magstest` | `SELECT * FROM card_comments WHERE card_id IN (SELECT id FROM kanban_cards WHERE project_id = '<project B id>');` | 0 rows |
| P5 | `emp@magstest` | Open the projects page. | Only project A appears. |

## Files

| # | Acting as | Query | Expected |
|---|---|---|---|
| Fi1 | `emp@magstest` | `SELECT * FROM files WHERE uploaded_by = current_employee_id();` | own files |
| Fi2 | `emp@magstest` | `SELECT * FROM files WHERE current_employee_id() = ANY (shared_with);` | shared-with-me files |
| Fi3 | `emp@magstest` | `SELECT * FROM files WHERE uploaded_by <> current_employee_id() AND NOT (current_employee_id() = ANY (shared_with));` | 0 rows |
| Fi4 | `emp@magstest` | `SELECT * FROM file_versions WHERE file_id NOT IN (SELECT id FROM files WHERE uploaded_by = current_employee_id() OR current_employee_id() = ANY (shared_with));` | 0 rows |

## Sanity (the catch-all)

| # | Acting as | Query | Expected |
|---|---|---|---|
| Z1 | `emp@magstest` | <pre>SELECT tablename, policyname<br>FROM pg_policies<br>WHERE schemaname = 'public' AND cmd = 'SELECT' AND qual = 'true'<br>  AND tablename IN (<br>    'roles','permissions','role_permissions',<br>    'leave_balances','leave_requests','timesheets','timesheet_entries',<br>    'projects','project_members','kanban_columns','kanban_cards','card_comments',<br>    'crm_contacts','crm_activities','crm_notes','crm_deals',<br>    'clients','invoices','invoice_line_items','payments',<br>    'payroll_runs','payroll_items','expenses','commissions',<br>    'announcement_reads','files','file_versions','employee_shifts'<br>  );</pre> | 0 rows. (Migration 009 step 11 already enforces this at apply-time, but verify post-apply too.) |
| Z2 | `super@magstest` | Spot-check that the app still works end-to-end as superuser: directory loads, an employee profile loads, kanban loads, an invoice opens, payroll list loads. | All work. |
| Z3 | Anonymous (no session) | `curl <supabase>/rest/v1/employees -H 'apikey: <anon>'` | Empty array, no error (RLS denies). |

## Deliberate exceptions (NOT regressions)

These tables are intentionally still readable by every authenticated user. They are documented inline in [009_rls_baseline_stopgap.sql](../../supabase/migrations/009_rls_baseline_stopgap.sql) and will be tightened by PR-E (full RBAC rewrite) once the appropriate permission and/or entity scope exists:

- `departments` — org structure used by directory.
- `whiteboards` — collaborative, no project FK or shared-with array yet.
- `announcements` — broadcast.
- `shifts` — shift catalog used by self-service shift picker.
- `company_settings`, `app_settings` — read by app chrome on every page.

## Rollback

If a regression appears in dev, the safe rollback is **not** to re-apply `using (true)` policies. Instead:

1. Identify the failing query / page from Sentry or the app.
2. Open a follow-up PR adding a narrower, additive SELECT policy (e.g. `<table>_select_for_<role>`) — RLS policies are OR'd, so additive policies only widen access.
3. Do **not** drop the migration 009 policies. Reverting to `using (true)` would re-open the §4 catastrophe.

If the migration itself fails to apply (e.g. step 11 sanity check raises), it's idempotent — fix the offending policy outside the migration and re-run.

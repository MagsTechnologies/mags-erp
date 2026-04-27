# Phase 0 Baseline Audit — MAGS Portal

**Date:** 2026-04-27
**Auditor:** Claude Code (per CLAUDE.md §5.1)
**Branch audited:** `mags-rebrand-2026-04-26`
**Status:** Awaiting Haze sign-off before any Phase 0 implementation work begins.

This report is a snapshot of the codebase as it stands today, scored against the non-negotiables in `CLAUDE.md` and `/docs/MAGS_Portal_Production_Buildout_Plan.md`. The headline finding is that the security baseline is far below what the charter requires: **the database trusts any authenticated user to read every row of every business table**, money math is on JS floats, and there is no CI, no env separation, no SSO, no MFA. None of this is surprising — Phase 0 exists precisely to fix it — but the `using (true)` blanket policies and a hardcoded service-role secret in `setup.sh` are the two issues that should not survive the week.

---

## 1. Repo structure (top 3 levels, excl. node_modules / .git / dist)

```
.
├── .claude/
├── Assets/
├── docs/
│   └── MAGS_Portal_Production_Buildout_Plan.md
├── public/
├── scripts/
│   ├── deploy-schema.mjs
│   ├── find-bad-uuids.mjs
│   ├── probe-db.mjs
│   └── verify-auth.mjs
├── src/
│   ├── assets/
│   ├── components/
│   │   ├── admin/  audit/  auth/  billing/  crm/  finance/
│   │   ├── home/   hr/     layout/ projects/ sharely/ ui/ whiteboard/
│   │   └── ErrorBoundary.jsx
│   ├── hooks/
│   ├── lib/
│   ├── pages/
│   │   ├── billing/  crm/  finance/  hr/  projects/
│   │   └── *.jsx (top-level page files)
│   └── store/
└── supabase/
    ├── .temp/
    ├── config.toml
    ├── migrations/   (8 files, 001 → 008)
    └── schema.sql    (~1100 lines, baseline schema)
```

No `.github/` directory — **no CI pipeline exists**. No `supabase/functions/` directory — **no Edge Functions exist**. No `tests/` or `e2e/` directory — **no test suite exists**.

---

## 2. Migrations inventory

Base file `supabase/schema.sql` (run-once via dashboard per README) is the foundation. Every numbered migration is additive on top of it.

| # | File | Summary |
|---|------|---------|
| — | `supabase/schema.sql` | Baseline: 32 tables across Admin/HR/Projects/CRM/Billing/Finance/Announcements/Files/Notifications, helpers `is_admin()` and `current_employee_id()`, blanket RLS (see §4). |
| 001 | `001_shifts_settings_audit.sql` | Adds `projects.parent_id`, auto-project-code + auto-seed-kanban-columns triggers, `shifts`/`employee_shifts`/`company_settings`/`app_settings`/`attendance_logs` tables, generic `log_audit_event()` trigger attached to 5 sensitive tables, finance + org-tree RPCs. |
| 002 | `002_fix_handle_new_user.sql` | Hardens `handle_new_user()` trigger: sets `search_path`, `ON CONFLICT DO NOTHING`, swallows errors so auth signup never fails. |
| 003 | `003_hr_system_phase1.sql` | Extends `employees` with entity/division/role/employment_type, adds 13 HR tables (contracts, document_templates, employee_documents, issues, issue_notes, clearance_templates, clearances, clearance_items, onboarding_templates, onboardings, onboarding_items, audit_logs), helpers `get_my_employee_id()`/`get_my_role()`, auto-onboarding/auto-clearance/auto-document/audit-log/compliance-autoflag triggers, role-aware RLS on every new table. |
| 004 | `004_hr_system_phase2_seeds.sql` | Seeds 15 document templates, ~35 clearance templates, ~50 onboarding templates with entity/division targeting (incl. FDCPA/TSR/UDAAP/HIPAA per regulated entity). |
| 005 | `005_hr_system_phase4_contracts_storage.sql` | Private `contracts` storage bucket (PDF only, 25 MB), role-aware folder-prefix RLS. |
| 006 | `006_hr_system_phase5_documents_storage.sql` | Private `employee-documents` bucket, same RLS shape (employee can write own folder). |
| 007 | `007_hr_system_phase6_clearance_storage.sql` | Private `clearance-certificates` bucket (PDF, 10 MB), admin/manager/employee read tiers. |
| 008 | `008_hr_system_phase9_notifications.sql` | `fn_notify` / `fn_notify_admins` helpers, per-event triggers (issue assign / note / compliance / doc-sent / onboarding-assign), pg_cron daily housekeeping (06:00 UTC) for expiry warnings + auto-expire of contracts and signed documents. |

Migrations are not Supabase-CLI-named (no `<timestamp>_<name>.sql`). They are sequentially numbered scripts that have been applied manually. **Hard Rule #4 risk** — no record of which env they ran against, no diff guarantee.

---

## 3. Tables and constraints

### From `supabase/schema.sql` (baseline — 32 tables)

| Table | Notable columns / constraints |
|---|---|
| `roles` | `name UNIQUE`, `permissions JSONB` (legacy enum-style RBAC) |
| `permissions` | `code UNIQUE`, `module` |
| `role_permissions` | `(role_id, permission_id)` PK |
| `profiles` | PK = `auth.users.id`, `is_admin BOOLEAN`, `role_id` FK → roles |
| `audit_log` | `action audit_action`, `old_data/new_data JSONB`, no entity_id, no actor_user_id named per spec |
| `departments` | self-referential `parent_id`, `head_id` FK → employees |
| `employees` | `salary NUMERIC(12,3)`, `currency` defaults JOD, `status employment_status`. Migration 003 adds entity/division/role/employment_type/etc. |
| `leave_balances` | `(employee_id, leave_type, year)` UNIQUE |
| `leave_requests` | `chk_leave_dates`, `status leave_status` |
| `timesheets` | `(employee_id, week_start)` implicit, `status timesheet_status` |
| `timesheet_entries` | `hours CHECK (0..24)`, FK → projects |
| `projects` | `code UNIQUE` (later made nullable in 001), `budget NUMERIC(14,3)`, `currency`, `parent_id` (added 001) |
| `project_members` | `(project_id, employee_id)` UNIQUE, `role TEXT` (free-form) |
| `kanban_columns` | `position INT`, `wip_limit INT` |
| `kanban_cards` | `priority CHECK`, `labels/checklist/attachments JSONB`, `estimated_hours/actual_hours NUMERIC(6,2)` |
| `card_comments` | FK → kanban_cards |
| `whiteboards` | `state JSONB` |
| `crm_contacts` | `contact_type crm_contact_type`, `tags/social_links JSONB` |
| `crm_activities` | `activity_type crm_activity_type` |
| `crm_notes` | `is_pinned` |
| `crm_deals` | `value NUMERIC(14,3)`, `probability CHECK 0..100`, `stage TEXT` (free-form, not enum) |
| `clients` | `payment_terms INT`, `crm_contact_id` FK |
| `invoices` | `invoice_number UNIQUE`, `client_id ON DELETE RESTRICT`, money columns NUMERIC(14,3), `status invoice_status` |
| `invoice_line_items` | `quantity NUMERIC(10,2)`, `unit_price/amount NUMERIC(14,3)` |
| `payments` | `amount NUMERIC(14,3)`, FK → invoices |
| `payroll_runs` | `status payroll_status`, money columns NUMERIC(14,3) |
| `payroll_items` | `(payroll_run_id, employee_id)` UNIQUE, full gross-to-net split as NUMERIC(12,3) |
| `expenses` | `status expense_status`, `amount NUMERIC(12,3)` |
| `commissions` | FK → crm_deals + invoices + payroll_runs, `is_paid BOOLEAN` |
| `announcements` | `priority announcement_priority`, `target_departments UUID[]` |
| `announcement_reads` | `(announcement_id, employee_id)` PK |
| `files` | self-referential `parent_id`, `shared_with UUID[]`, `version INT` |
| `file_versions` | append-only history |
| `notifications` | `user_id` FK → auth.users, `is_read` |

### Added by migrations 001 / 003 (HR system — 16 more tables)

| Table | Purpose |
|---|---|
| `shifts`, `employee_shifts`, `company_settings`, `app_settings`, `attendance_logs` | Shift catalog + assignments, singleton company settings, key-value app settings, clock in/out log. |
| `contracts` | `contract_type CHECK`, `entity CHECK` (6 entities), `currency CHECK ('JOD','USD','AED')`, `governed_by CHECK ('Jordanian/Florida/UAE Law')`, `status CHECK` (6-state lifecycle), `parent_contract_id` for renewals. |
| `document_templates` | `document_type CHECK` (15 enums), `applies_to_entities/divisions/employment_types TEXT[]`, `(document_type, name) UNIQUE`. |
| `employee_documents` | `status CHECK` (6 states), `expiry_date`, FK → templates. |
| `issues` | `issue_type CHECK` (8 enums), `priority CHECK`, `status CHECK` (6-state), `confidentiality_level CHECK`, `resolution_type CHECK`. |
| `issue_notes` | `visible_to_employee BOOLEAN`. |
| `clearance_templates`, `clearances`, `clearance_items` | Offboarding checklist with categories (it/finance/hr/department/compliance), `(category, item_name) UNIQUE`. |
| `onboarding_templates`, `onboardings`, `onboarding_items` | Mirror structure for new-hire ramp. |
| `audit_logs` (plural) | `action CHECK` (create/update/delete/status_change/sign/upload/download), populated by `fn_audit_row_change()` trigger on 8 sensitive tables. **Note: separate from the legacy `audit_log` (singular).** |

**Total: ~48 tables.**

### Constraint gaps vs CLAUDE.md §2.3 / Hard Rule #8

`entity_id` (FK to entities table) is **not present anywhere** — `entity` is a free-text column with a CHECK constraint, only on `employees`, `contracts`, `issues`. Nothing on projects, kanban, CRM, invoices, payroll, expenses, commissions, files, announcements, etc. **There is no `entities` table at all.**

`created_by` / `updated_by` columns are absent on most tables — present only on `contracts` (created_by), `invoices` (created_by), `expenses` (approved_by — different intent), `whiteboards` (created_by), `clearances` (initiated_by). The audit-trigger on `audit_logs` records `actor_id` but the rows themselves don't carry attribution.

`deleted_at` columns are **absent on every table.** Soft-delete is not implemented anywhere.

---

## 4. RLS policy inventory

### 4.1 Baseline (`schema.sql`) — the critical issue

A `DO $$ … $$` loop ([`supabase/schema.sql:903-941`](supabase/schema.sql#L903-L941)) creates a 4-policy bundle on **30 tables**:

- `<table>_select_authenticated` → `FOR SELECT USING (true)`  ← **`using (true)` blanket — Hard Rule #2 violation**
- `<table>_insert_admin` → `WITH CHECK (is_admin())`
- `<table>_update_admin` → `USING (is_admin()) WITH CHECK (is_admin())`
- `<table>_delete_admin` → `USING (is_admin())`

Tables affected (every domain table in the baseline schema): `roles, permissions, role_permissions, departments, employees, leave_balances, leave_requests, timesheets, timesheet_entries, projects, project_members, kanban_columns, kanban_cards, card_comments, whiteboards, crm_contacts, crm_activities, crm_notes, crm_deals, clients, invoices, invoice_line_items, payments, payroll_runs, payroll_items, expenses, commissions, announcements, announcement_reads, files, file_versions`.

**Concretely: any authenticated employee can `SELECT * FROM payroll_items` and read every salary, every commission, every invoice. RLS is enabled but provides zero confidentiality.**

### 4.2 Special policies in baseline

| Table | Policies | Notes |
|---|---|---|
| `profiles` | select=any auth, insert=self-or-admin, update=self-or-admin, delete=admin | Anyone can read every profile. |
| `audit_log` (singular) | select=admin, insert=any auth, update=deny, delete=deny | Append-only — good. |
| `notifications` | select/update/delete=own (`user_id = auth.uid()`), insert=any auth | Correct shape. |
| `leave_requests`, `timesheets`, `timesheet_entries`, `expenses`, `kanban_cards`, `card_comments`, `announcement_reads`, `files` | Self-service additive INSERT/UPDATE policies | These are **additive on top of** the blanket admin-only policies above. Permissive — they widen access, they don't narrow the blanket SELECT. |

### 4.3 Migration 001 — same pattern, smaller surface

`shifts`, `employee_shifts`, `company_settings`, `app_settings` get the same 4-policy bundle ([`001_shifts_settings_audit.sql:234-262`](supabase/migrations/001_shifts_settings_audit.sql#L234-L262)) — **`using (true)` SELECT** for any authenticated user. Hard Rule #2 violation × 4.

`attendance_logs` is the **only** table in migration 001 that has narrow policies:
- `attendance_select_self` / `attendance_insert_self` / `attendance_update_self` — `employee_id = current_employee_id() OR is_admin()` ([`001:210-224`](supabase/migrations/001_shifts_settings_audit.sql#L210-L224))

### 4.4 Migration 003 — better shape, still enum-driven

The HR-system tables get genuinely role-aware policies via `get_my_role()` (returns `'admin' | 'manager' | 'employee'`):

| Table | Policies (RLS shape) |
|---|---|
| `employees` | `employees_role_select` (admin=all, manager=self+reports, employee=self), `employees_admin_all` |
| `contracts` | `contracts_select` (same tier), `contracts_admin_write` |
| `document_templates` | `..._admin` (write), `..._authenticated_read` |
| `employee_documents` | tier select, admin write |
| `issues` | tier select with confidentiality filter, insert any auth, admin/manager update, admin delete |
| `issue_notes` | tier select with `visible_to_employee` filter, admin/manager write |
| `clearances`, `clearance_items`, `clearance_templates` | admin-only (clearance_items adds responsible-party SELECT) |
| `onboardings`, `onboarding_items`, `onboarding_templates` | admin-write, employee-self SELECT |
| `audit_logs` (plural) | admin SELECT only, no INSERT/UPDATE/DELETE policy (so default-deny — append-only relies on triggers running as SECURITY DEFINER) |

These are not `using (true)` — but they hardcode `'admin'`/`'manager'`/`'employee'` and are not entity-scoped (a Zlend manager could read MAGS contracts because there is no `entity_id` filter at all). They will need to be rewritten in Phase 0 task #6.

### 4.5 Storage bucket policies (migrations 005–007)

`contracts`, `employee-documents`, `clearance-certificates` buckets all use the path-prefix pattern `<employee_id>/<doc_id>/<file>` and check `get_my_role()` + folder match. Reasonable shape, same enum-driven concern.

### 4.6 Tables with RLS **disabled**

None — `ALTER TABLE … ENABLE ROW LEVEL SECURITY` is called on every table created. The problem is the policies, not the toggle.

---

## 5. Role / permission check inventory (file:line)

### App code (Hard Rule #3 violations — every one of these must be replaced with `hasPermission()` in Phase 1)

| File:line | Pattern |
|---|---|
| [src/store/authStore.js:76](src/store/authStore.js#L76) | `getRole: () => get().profile?.role \|\| 'employee'` |
| [src/store/authStore.js:78](src/store/authStore.js#L78) | `isAdmin: () => get().profile?.role === 'admin'` |
| [src/store/authStore.js:79](src/store/authStore.js#L79) | `isManager: () => ['admin','manager'].includes(get().profile?.role)` |
| [src/store/authStore.js:80](src/store/authStore.js#L80) | `hasRole: (...roles) => roles.includes(get().profile?.role)` |
| [src/components/auth/RoleGuard.jsx:17,43](src/components/auth/RoleGuard.jsx#L17) | `roles.includes(role)` and `when.includes(profile.role)` |
| [src/components/home/HRDashboard.jsx:60-61,220-221](src/components/home/HRDashboard.jsx#L60) | `if (role === 'admin') … else if (role === 'manager') …` |
| [src/pages/hr/DirectoryPage.jsx:88,180-181](src/pages/hr/DirectoryPage.jsx#L88) | Inline `role === 'admin' / 'manager' / 'employee'` for badges and copy |
| [src/pages/hr/EmployeeProfilePage.jsx:268-269](src/pages/hr/EmployeeProfilePage.jsx#L268) | Same — badge styling driven by `emp.role === 'admin' / 'manager'` |
| [src/pages/hr/IssueFormPage.jsx:45](src/pages/hr/IssueFormPage.jsx#L45) | Filter staff list by `e.role === 'admin' \|\| e.role === 'manager'` |
| 14 pages import `RoleGuard` (see §6) — every one couples UI gating to the same enum. |

The `roles` and `permissions` tables in the baseline schema exist but are **completely unused by the app code**. Permissions live as a JSONB blob on `roles` ([schema.sql:92](supabase/schema.sql#L92)) — never read by the frontend.

### Database functions

- `is_admin()` ([schema.sql:848-854](supabase/schema.sql#L848)) — reads `profiles.is_admin BOOLEAN`. Used by every blanket-RLS policy.
- `get_my_role()` ([003:98-105](supabase/migrations/003_hr_system_phase1.sql#L98)) — reads `employees.role TEXT`. Used by HR-module policies.
- `current_employee_id()` ([schema.sql:857](supabase/schema.sql#L857)), `get_my_employee_id()` ([003:89](supabase/migrations/003_hr_system_phase1.sql#L89)) — duplicate functions doing the same lookup against different tables. Naming drift to clean up.

There is no `auth.has_permission(perm, entity)`, `auth.user_entities()`, or `auth.is_superuser()` function as the charter requires.

---

## 6. `service_role` key references

**Source code: zero references.** Greps for `service_role`, `SERVICE_ROLE`, `supabaseServiceKey` against `src/`, `scripts/`, and `supabase/functions/` (none exists) all return no matches.

**Frontend client** ([src/lib/supabase.js:3-4](src/lib/supabase.js#L3)) correctly uses `VITE_SUPABASE_ANON_KEY`. `.env`, `.env.development`, `.env.production` all hold an anon (publishable) key, not a service-role key.

**One leak point** — [setup.sh:8,16,44-65](setup.sh#L8):

```bash
# 1. Your Supabase SERVICE_ROLE key (from Supabase Dashboard > Settings > API > service_role)
SUPABASE_SERVICE_KEY="YOUR_SERVICE_ROLE_KEY_HERE"  # <-- REPLACE THIS
```

The script template tells the operator to paste a service-role key into a shell file in the repo and use it to call `auth/v1/admin/users`. Even with `YOUR_SERVICE_ROLE_KEY_HERE` as the committed placeholder, this is a footgun: a one-off setup invocation will leave the real secret in shell history, in any `setup.sh.bak`, and on disk. **Hard Rule #1 spirit-violation, P1.** The script also bundles a GitHub PAT into the same file, same problem. Fix: move to a documented manual-step in `/docs/runbooks/initial-setup.md`, or move to an Edge Function invoked with a one-time bootstrap token.

---

## 7. Raw `DELETE` on domain tables (Hard Rule #5)

12 call sites. All are hard deletes — no `deleted_at` column exists on any table.

| File:line | Table | Notes |
|---|---|---|
| [src/store/notificationStore.js:108](src/store/notificationStore.js#L108) | `notifications` | User-initiated dismiss. |
| [src/pages/AdminPage.jsx:584](src/pages/AdminPage.jsx#L584) | `role_permissions` | Pivot row removal — arguably acceptable for join tables but should still be audited. |
| [src/pages/ProjectsPage.jsx:122](src/pages/ProjectsPage.jsx#L122) | `projects` | Sub-project delete. |
| [src/pages/billing/InvoiceEditor.jsx:125](src/pages/billing/InvoiceEditor.jsx#L125) | `invoice_line_items` | Replace-then-reinsert pattern in invoice save. |
| [src/pages/projects/KanbanBoard.jsx:60](src/pages/projects/KanbanBoard.jsx#L60) | `kanban_cards` | Card delete. |
| [src/pages/hr/AnnouncementsPage.jsx:75](src/pages/hr/AnnouncementsPage.jsx#L75) | `announcement_reads` | Mark-unread (toggle). Acceptable as join-table. |
| [src/pages/hr/AnnouncementsPage.jsx:114](src/pages/hr/AnnouncementsPage.jsx#L114) | `announcements` | Hard delete — should be soft. |
| [src/pages/hr/ContractFormPage.jsx:198](src/pages/hr/ContractFormPage.jsx#L198) | `contracts` | **Compliance-sensitive — must be soft, with retention policy.** |
| [src/pages/hr/DocumentTemplatesPage.jsx:88](src/pages/hr/DocumentTemplatesPage.jsx#L88) | `document_templates` | Template management. |
| [src/pages/hr/EmployeeFormPage.jsx:130](src/pages/hr/EmployeeFormPage.jsx#L130) | `employees` | **PII — must be soft + erasure flow.** |

`AdminPage.jsx:347` and `AnnouncementsPage.jsx:76` are JS `Set.delete()` calls — false positives, not Supabase deletes.

---

## 8. Money / currency handling

**Verdict: JS floats throughout the frontend, `NUMERIC` decimals in Postgres. Hard Rule #7 is violated wherever the frontend touches money.**

### Postgres side (correct)

- `employees.salary NUMERIC(12,3)` — JOD's 3 fils precision.
- Invoice/payment/payroll tables use `NUMERIC(14,3)` or `NUMERIC(12,3)`.
- `commissions.amount NUMERIC(12,3)`, `expenses.amount NUMERIC(12,3)`.
- Currency is a free-text column (`TEXT DEFAULT 'JOD'`) on every monetary table — only constrained on `contracts.currency CHECK ('JOD','USD','AED')`. No FK to a currencies table, no `fx_rates` table, no `base_amount` triple as the charter requires.

### Frontend side (broken)

`Number()` casts and `.toFixed(3)` are used for all money math. Examples:

| File:line | Pattern |
|---|---|
| [src/pages/billing/InvoiceEditor.jsx:111-115](src/pages/billing/InvoiceEditor.jsx#L111) | `Number(subtotal.toFixed(3))`, `Number(taxAmount.toFixed(3))`, `Number(total.toFixed(3))` for invoice totals. |
| [src/pages/billing/InvoiceEditor.jsx:139](src/pages/billing/InvoiceEditor.jsx#L139) | `Number((Number(l.quantity\|\|0) * Number(l.unit_price\|\|0)).toFixed(3))` — line-item amount via float multiply. |
| [src/pages/billing/InvoiceEditor.jsx:164,170,174-175](src/pages/billing/InvoiceEditor.jsx#L164) | Payment recorded via `prompt()` → `Number(amount)`, then float compare to mark `paid` vs `partially_paid`. |
| [src/pages/billing/ClientsView.jsx:36](src/pages/billing/ClientsView.jsx#L36) | Outstanding balance = `Number(i.total\|\|0) - Number(i.amount_paid\|\|0)`. |
| [src/pages/finance/CommissionsView.jsx:40-42](src/pages/finance/CommissionsView.jsx#L40) | `reduce((s, c) => s + Number(c.amount), 0)` for commission totals. |
| [src/pages/finance/ExpensesView.jsx:59,85-91](src/pages/finance/ExpensesView.jsx#L59) | `Number(form.amount)` on submit; reductions and per-category sums via float. |
| [src/pages/finance/FinanceOverview.jsx:101,105](src/pages/finance/FinanceOverview.jsx#L101) | `(rev / 1000).toFixed(1)` — display only, lower risk. |
| [src/pages/hr/ContractDetailPage.jsx:23](src/pages/hr/ContractDetailPage.jsx#L23), [ContractsListPage.jsx:22](src/pages/hr/ContractsListPage.jsx#L22) | `Number(amount).toLocaleString(...)` for salary display. |

No `decimal.js` or `dinero.js` in `package.json`. Any sum involving more than two values, or any cross-currency comparison, is one float-rounding cascade away from a wrong number.

---

## 9. UI routes that need permission gating but don't have it

`App.jsx` only defines `ProtectedRoute` ([App.jsx:43-56](src/App.jsx#L43)) which checks `user` is logged in. No route checks role or permission. `RoleGuard` is applied **inside** page components — meaning the route mounts and the page renders shell + chrome before the guard hides the body.

### Routes with no route-level guard at all

| Route | Page | Should be gated to | Has inner RoleGuard? |
|---|---|---|---|
| `/admin/*` | AdminPage | `superuser` + `admin:*` permission | Yes — inside the page ([AdminPage.jsx:283](src/pages/AdminPage.jsx#L283)), only on a sub-section. |
| `/finance` | FinancePage | `finance:view` | **No.** |
| `/billing` | BillingPage | `billing:view` | **No.** |
| `/hr/contracts*`, `/hr/documents*`, `/hr/clearances*`, `/hr/onboardings*`, `/hr/issues*`, `/hr/notifications` | various HR pages | `hr:contracts:view` / `hr:documents:view` / etc. | Inner `RoleGuard` on Contract/Document/Clearance/Issue Detail, Form, and Templates pages — but not on list pages. |
| `/hr/directory*`, `/hr/org`, `/hr/announcements`, `/hr/timesheet`, `/hr/shifts`, `/hr/leave`, `/hr/history`, `/hr/my-onboarding`, `/hr/my-issues` | HR pages | At minimum, MFA + `hr:*:view` per area | None. |
| `/projects`, `/crm`, `/crm/:id`, `/time`, `/academy`, `/home` | Projects / CRM / Time / Academy / Home | Permission-scoped per module | None. |

### Specific gaps inside `RoleGuard`-using pages

`RoleGuard` itself is enum-driven (`profile.role` only, no entity scoping, no permission check) and explicitly self-described as "UI-only" ([RoleGuard.jsx:9](src/components/auth/RoleGuard.jsx#L9)) — "Backend RLS (Phase 1) is the real enforcement." Today the backend is also not enforcing meaningfully (see §4).

### MFA gates

There are no AAL2 / MFA route guards anywhere. CLAUDE.md §2.5 requires MFA on any payroll/finance/admin/salary route. Today `/finance`, `/admin`, `/billing`, contract-edit, salary-edit are reachable with a password-only session.

---

## 10. Other relevant findings

- **No `entities` table exists.** Multi-entity isolation is currently a TEXT column with a CHECK constraint on three tables. Cannot reference `entity_id`, cannot scope by entity.
- **No CI** — no `.github/workflows/`. Lint/test/build runs nowhere automatically.
- **No tests** — no `vitest`, `playwright`, or `pgtap` in `package.json`. No `tests/` or `e2e/` directory. Phase 0 task #7 (pgTAP harness) and the testing minimum bar in §3.3 of CLAUDE.md are starting from zero.
- **No Edge Functions** — `supabase/functions/` doesn't exist. Any "must move to server side" Phase 0 work (e.g. service-role replacement, admin user creation) needs the directory + first function created.
- **No Sentry** — no `@sentry/*` dependency, no DSN in env files. Errors today either bubble to the React error boundary or get swallowed.
- **Single environment** — `.env.production` and `.env.development` both point to the same Supabase project (`qjzcqknsitmzmczrmaha`). Dev = staging = prod today. Hard Rule #4 risk: "no hand-edits in dashboard" cannot be enforced when there is only one project to hand-edit.
- **Two parallel audit tables** — legacy `audit_log` (singular, schema.sql) and new `audit_logs` (plural, migration 003) coexist with overlapping triggers and incompatible column shapes (`user_id` vs `actor_id`, `audit_action` enum vs free TEXT). Phase 0 task #8 needs to consolidate.
- **`profiles.is_admin BOOLEAN` is the de-facto superuser flag today** but it isn't named `is_superuser` and isn't restricted to one account.
- **Auth is email + password only.** No Google Workspace OAuth, no domain restriction (`hd` parameter), no MFA. Anyone with a Supabase password can sign in.

---

## 11. Risk-ranked fix list (mapped to Phase 0 tasks in CLAUDE.md §5.2)

| Rank | Risk | Severity | Phase 0 task |
|---|---|---|---|
| **P0** | Every authenticated user can SELECT every row of every domain table (`using (true)` on 30+ tables in baseline + 4 more in mig 001). Salaries, contracts, payroll, expenses, invoices all visible to any logged-in employee. | Catastrophic | §5.2 #6 RLS rewrite + §5.2 #7 pgTAP coverage |
| **P0** | `setup.sh` instructs operator to paste service-role key + GitHub PAT into a shell file in the repo. Hard Rule #1 spirit-violation, easy accidental commit. | High | §5.2 #10 (replace with Edge Function bootstrap or runbook) |
| **P0** | Money math on JS floats throughout billing / finance / contract display. Will produce wrong totals on multi-line invoices and any sum > ~10 entries. | High (financial integrity) | New ticket: introduce `dinero.js`, port InvoiceEditor + Commissions/Expenses sums. Aligns with §1.1 Phase 4 prep but the float removal needs to land in Phase 0 to avoid baking floats deeper. |
| **P1** | No `entity_id` and no `entities` table. Multi-entity isolation cannot be enforced — a Zlend user can already read MAGS data via §4 baseline policies, and even after fixing those, role-aware mig-003 policies have no entity scoping. | High (compliance) | §5.2 #1 + new ticket: add `entities` table + `entity_id` to every domain table |
| **P1** | `audit_log` and `audit_logs` are two tables with overlapping triggers. Audit trail isn't authoritative. | High (compliance) | §5.2 #8 Audit log infra |
| **P1** | RBAC tables exist (`roles`, `permissions`, `role_permissions`) but are unused. App relies on `profile.role` enum. | High | §5.2 #2 RBAC schema + #3 permissions seed + #4 roles seed |
| **P1** | Hard `DELETE` on `employees`, `contracts`, `announcements`, `documents`, etc. — no `deleted_at`, no retention. PII / compliance documents can be irreversibly destroyed by any admin. | High | §5.2 #9 Soft-delete migration |
| **P1** | No CI, no tests. Every change ships unverified. | High | §5.2 #12 CI pipeline |
| **P1** | One Supabase project for dev + prod. Hand-edits in the dashboard during development corrupt prod data. | High | §5.2 #11 Three-env setup |
| **P2** | No SSO, no MFA. Single-factor password auth on payroll. (Phase 1 work, but the longer it waits the worse.) | High | Phase 1 §1.3 — schedule immediately after Phase 0 |
| **P2** | No Sentry, no structured logs. Bugs found by users not by tools. | Medium | §5.2 #13 Sentry wiring |
| **P2** | No backup discipline beyond Supabase defaults; no restore drill. | Medium | §5.2 #14 Backup script + #15 Restore drill |
| **P2** | `roles`/`permissions` baseline schema and `RoleGuard` use enum-strings. Need replacement with `hasPermission()` once RBAC tables exist. | Medium | §5.2 #6 (during RLS rewrite, swap helpers) |
| **P3** | Migrations are sequentially-numbered scripts, not Supabase-CLI-named (`<timestamp>_<name>.sql`). Risk of re-application drift across new envs. | Medium | Convert during §5.2 #11 env rollout |
| **P3** | Two helper functions with same purpose (`current_employee_id` vs `get_my_employee_id`), and `is_admin` vs `get_my_role` overlap. | Low | Cleanup during §5.2 #6 |
| **P3** | No ADRs in `/docs/decisions/`. `CLAUDE.md` requires them for non-obvious choices going forward. | Low | Start writing them as Phase 0 tickets land |

---

## 12. Recommended sequencing for sign-off

If Haze approves this audit, I propose Phase 0 tickets land in this order so each step builds on the last and the worst risks are mitigated first:

1. **PR-A (P0):** Strip service-role from `setup.sh`; replace with Edge Function or runbook. Committed before anything else so the secret-handling habit is right.
2. **PR-B (P0 stopgap):** Single migration that drops every `using (true)` SELECT policy in the baseline + mig 001, replaces with `is_admin() OR <self-service condition>` per table. Buys time before the full RBAC rewrite. Ships with a manual leak-test checklist.
3. **PR-C (P1):** §5.2 #1 schema baseline (`created_by` / `updated_by` / `deleted_at` / `entity_id`) + new `entities` table seeded with 6 rows.
4. **PR-D (P1):** §5.2 #2–5 RBAC schema, permissions seed (~120, list to confirm with you first), roles seed, superuser flag.
5. **PR-E (P1):** §5.2 #6 RLS rewrite per module (HR first), built on `auth.has_permission()` + `auth.user_entities()`.
6. **PR-F (P1):** §5.2 #7 pgTAP harness + §5.2 #12 CI so PR-E has tests blocking merge.
7. **PR-G (P1):** §5.2 #8 audit log consolidation (drop legacy `audit_log`, keep `audit_logs`, in-transaction trigger on every domain table).
8. **PR-H (P1):** §5.2 #9 soft-delete migration + replace 12 hard `DELETE` call sites.
9. **PR-I (P0 follow-up):** Replace JS-float money math with `dinero.js` everywhere identified in §8.
10. **PR-J (P1):** §5.2 #10 strip / re-document any remaining server-side admin needs in Edge Functions.
11. **PR-K (P1):** §5.2 #11 staging + prod Supabase projects, env separation, deploy keys.
12. **PR-L (P2):** §5.2 #13 Sentry + §5.2 #14–15 backups + restore drill.

Each PR is one ticket per CLAUDE.md §3.1.

---

**Awaiting your sign-off on this audit before opening PR-A.** If anything in the risk ranking looks wrong to you, push back now — re-ordering after PR-A lands is more expensive than re-ordering today. Three open questions for you specifically:

1. **`setup.sh` future:** keep as a runbook step, or promote to an Edge Function with a one-time bootstrap token? I'd lean Edge Function, but it adds the "create supabase/functions/" decision to the critical path.
2. **Legacy vs new audit table:** OK to drop `audit_log` (singular, baseline) entirely and keep only `audit_logs` (plural, mig 003) as the audit table going forward? Migrations would need to backfill/copy any existing data first.
3. **`entities` seed:** can you confirm the 6 entity records (id, slug, name, governing_law, default_currency, primary_color, accent_color) so PR-C doesn't block on a follow-up?

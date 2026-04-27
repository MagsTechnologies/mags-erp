# CLAUDE.md — MAGS Portal Engineering Charter

> This file is loaded by Claude Code at the start of every session. It is the single source of truth for how this codebase is built, what's non-negotiable, and how we work together. **Read it fully before each session** — even if you think you remember.

---

## How to use this file

**For Haze (the human):**
1. Save this file as `CLAUDE.md` at the root of the MAGS Portal repository.
2. Place `MAGS_Portal_Production_Buildout_Plan.md` at `/docs/MAGS_Portal_Production_Buildout_Plan.md` in the same repo.
3. Open Claude Code in the repo. Your first message in any new session is just:
   > *"Read CLAUDE.md and the buildout plan in /docs. If this is your first session on this repo, run the Phase 0 audit (Section 5.1). Otherwise, tell me where we left off and what you propose to tackle next."*

**For Claude Code (you):**
- This file overrides any default behavior or assumptions.
- If anything in this file is ambiguous, stop and ask Haze. Do not guess on architecture.
- If anything in this file conflicts with what's in the codebase, flag it. Do not silently "fix" it without confirming.

---

## 1. The product

**MAGS Portal** is the internal multi-entity company portal for **Mags Group** (a Jordanian tech + BPO holding). It runs HR, CRM, Finance, Billing, Projects, Time, Academy, and Admin for **six entities**: MAGS, Blackstone (BSCG), Zlend, BSDS, Juva, ZRG. Each entity has its own governing law (Jordan / Florida / UAE), default currency (JOD / USD / AED), and brand identity.

**Single superuser:** `tech@mags-group.com`. This is Haze's admin account. It bypasses permission checks but **everything it does is audited**.

**Stack:**
- Frontend: React + Vite + TypeScript + Tailwind
- Backend: Supabase (Postgres, Auth, Storage, Realtime, Edge Functions)
- Email: Resend
- Errors: Sentry
- Logs: Logflare or Axiom (Supabase-native logs first)
- Analytics: PostHog (free tier)
- E-sign: build in-portal (PDF + audit trail), no DocuSign integration in v1
- Accounting integration: **Odoo per-entity** (we push journal entries to Odoo as system-of-record; the portal is the operational layer)

**What's built (as of project handoff):**
- HR module ~70%: directory, org, timesheets, leave, history, issues, contracts (with multi-jurisdiction), document templates, clearances (with certificate page), onboardings, notifications.
- Multi-entity constants and brand colors are wired throughout HR.
- Auth via Supabase, basic role helpers (`isAdmin`, `isManager`, `hasRole`) — **but informal, not table-driven**.
- ~20 tables, file storage buckets, realtime on notifications.
- Other modules: shells with light implementation. Projects (kanban + checklists), CRM (12-stage pipeline, basic), Finance (tabbed hub, mostly read-only), Billing (invoice lifecycle), Time (compliance reference), Academy (coming-soon), Admin (basic).

**What's not built (your job):**
- Real RBAC. Real RLS coverage. Real SSO. Real MFA. Real audit log discipline. Real environment separation. Real backups. Real testing. Real settings hub. Real depth in Projects/CRM/Finance/Billing/Time/Academy.

---

## 2. Architectural decisions — NON-NEGOTIABLE

If you find yourself wanting to bend any of these, **stop and ask Haze**. Do not bend silently.

### 2.1 RBAC is table-driven, not enum-driven
- Tables: `permissions`, `roles`, `role_permissions`, `user_roles` (scoped to `entity_id`), `user_permission_overrides`.
- Permissions are named `resource:action` (e.g. `contracts:create`, `payroll:view`, `employees:edit_salary`). Seeded via migration. ~120 permissions target.
- Roles are bundles. Canonical seed roles: `superuser`, `admin`, `hr_manager`, `hr_associate`, `finance_lead`, `finance_associate`, `bd_lead`, `bd_rep`, `manager`, `employee`, `viewer`, `external_auditor`.
- A role assignment is **always entity-scoped** unless the role is `superuser`.
- **Never** write `if (user.role === 'admin')` in app code. Use `hasPermission('resource:action', entityId)`.
- Superuser is a boolean `is_superuser` on `profiles`/`employees`. Granted only to `tech@mags-group.com`. Bypasses checks. **Still fully audited** with `superuser_action: true` flag on the audit row.

### 2.2 Row-Level Security is the security boundary
- **Every domain table has RLS enabled with real policies.** No exceptions. No `using (true)` shortcuts.
- Policies use a Postgres helper: `auth.has_permission(perm text, entity uuid) returns boolean` and `auth.user_entities() returns uuid[]`.
- Standard policy shape:
  ```sql
  -- SELECT
  using (
    auth.is_superuser()
    or (auth.has_permission('<resource>:view', entity_id) and entity_id = any(auth.user_entities()))
  )
  ```
- Self-service tables (own leave, own timesheet) get an additive policy: `or user_id = auth.uid()`.
- App-layer checks are belt-and-braces only. The DB is the wall.

### 2.3 Multi-entity isolation
- Every domain row has `entity_id uuid not null references entities(id)`.
- Frontend keeps `currentEntityId` in a context. The `EntitySwitcher` in the navbar changes it. **Switching entity refetches data; it does not just filter local state.**
- Cross-entity reports require `reports:cross_entity` permission and use a separate aggregation path.
- A user who has roles at MAGS only must not be able to read a single row of Zlend data via any path. **Test this explicitly with pgTAP for every table.**

### 2.4 Audit log is sacred
- Table: `audit_logs`. **Append-only.** No `UPDATE` or `DELETE` from app code. Enforced by RLS (no policy permits `update`/`delete`).
- Every mutation in the app writes one row: `actor_user_id`, `actor_entity_id`, `action` (e.g. `contract.signed`), `resource_type`, `resource_id`, `before` (jsonb), `after` (jsonb), `superuser_action` (bool), `ip`, `user_agent`, `created_at`.
- Mutations from Edge Functions also write audit rows. Webhooks too.
- Audit log writes happen in the **same transaction** as the mutation. If the mutation rolls back, so does the audit. Use a Postgres trigger pattern or a wrapping function.

### 2.5 Auth: SSO + MFA
- **Primary auth:** Google Workspace OAuth via Supabase Auth, locked to `mags-group.com` (and any sister domains Haze owns) via the `hd` parameter. Configure in Supabase Auth settings.
- **Fallback:** email + password, admin-invite-only, used for external auditors and contractors without `mags-group.com` accounts.
- **MFA (TOTP):** required for any user with a role that includes any permission matching `payroll:*`, `finance:*`, `admin:*`, `employees:edit_salary`, or for superuser. Enforce via:
  - DB check: `aal2_required` boolean on session check
  - Frontend AAL2 route guard
  - RLS double-check: sensitive tables require `auth.jwt() ->> 'aal' = 'aal2'`
- Sessions: 12h sliding for normal roles, 4h for sensitive roles, force re-auth (not refresh) for any payroll mutation.

### 2.6 Migrations only via Supabase CLI
- All schema changes go through `supabase migration new <name>`.
- **No edits in the Supabase dashboard after Phase 0 setup.** They don't propagate.
- Migrations are idempotent where possible (`create table if not exists`, `do $$ ... $$`).
- Migrations include forward-only logic; we don't write down-migrations (we forward-fix).
- Every migration includes a comment header: purpose, related ADR, ticket ID.

### 2.7 Three environments
- `mags-portal-dev` — your sandbox, reset freely.
- `mags-portal-staging` — mirrors prod, used for E2E tests and pre-release smoke testing.
- `mags-portal-prod` — touched only via tagged release.
- Each has its own Supabase project, env vars, anon key. **Never** point dev/staging code at prod.

### 2.8 No `service_role` key in the frontend, ever
- The `service_role` key bypasses RLS. It belongs only in Edge Functions and CI/CD.
- If you need a privileged operation from the frontend, write an Edge Function with the privilege check inside it.
- If you find a `service_role` key in frontend code or `.env.local`-style frontend env, that's a P0 issue. Fix it before any other work.

### 2.9 Soft delete only
- No hard `DELETE` from app code on any domain table.
- Add `deleted_at timestamptz` columns. Filter `deleted_at is null` in default views.
- A scheduled Edge Function hard-deletes rows older than retention policy (per data class).
- Audit log is exempt — never deleted.

### 2.10 Multi-currency and money math
- Every monetary column is a triple: `amount numeric(18,4)`, `currency char(3)`, plus a derived `base_amount` (in MAGS reporting currency, default USD) using cached `fx_rates`.
- **Never** use JS floats for money. Use a decimal library (`decimal.js` or `dinero.js`) on the frontend; use `numeric` in Postgres.
- All money math has unit tests with known values (especially payroll gross-to-net per jurisdiction).

---

## 3. How we work

### 3.1 Ticket-sized work
- One ticket = one PR = one Claude Code session ideally.
- "Build CRM" is not a ticket. "Add `deals` table with migration, RLS policies, pgTAP tests, and TypeScript types generated" is.
- Before starting any non-trivial work, **propose the ticket breakdown** to Haze and wait for confirmation.

### 3.2 Branch, commit, PR
- Trunk-based. Branch from `main` as `feat/<short-name>`, `fix/<short-name>`, `chore/<short-name>`.
- Conventional Commits format: `feat(hr): add bulk import for employees`.
- PR description template (auto-fill from `.github/pull_request_template.md`):
  - What changed
  - Why (link to ADR or ticket)
  - DB changes (migration name + summary)
  - RLS changes (policies added/modified)
  - Tests added (unit / pgTAP / E2E)
  - Audit events emitted
  - Manual test steps
  - Screenshots (if UI)
- Branch protection on `main`: required CI green, required PR review (Haze reviews; you don't merge your own PRs without his approval).

### 3.3 Testing — minimum bar per PR
- **Unit tests (Vitest):** all new pure functions (date math, currency, payroll, RBAC helpers, validation).
- **pgTAP tests:** every new or modified RLS policy. Each policy gets at minimum:
  - Positive: user with permission + correct entity → can access.
  - Negative role: user without permission → cannot access.
  - Negative entity: user with permission at entity A → cannot access entity B.
- **Playwright E2E:** if the change touches a critical journey (login, role gate, money mutation, signed-document flow), update or add a Playwright test.
- **No tests skipped without a written reason in the PR description.**

### 3.4 Documentation
- **ADRs** at `/docs/decisions/NNNN-title.md` for any non-obvious choice. Format: Context, Decision, Consequences. Numbered, dated.
- **Runbooks** at `/docs/runbooks/<scenario>.md` for operational scenarios as they emerge (deploy, restore backup, rotate keys, handle locked-out user, payroll month-end close, GDPR erasure request).
- **Module overview** at `/docs/modules/<module>.md` updated when the module materially changes.
- **Update this `CLAUDE.md`** when an architectural decision is added or changed — but only with Haze's explicit OK.

### 3.5 Code review expectation
- Haze reviews every PR. Diffs are read line-by-line for: SQL, RLS, money math, permission checks, anything in `/edge-functions/`.
- You read your own diffs before requesting review. Self-review checklist in the PR template.

### 3.6 When to ask Haze before proceeding
**Always ask** when:
- Schema change touches `permissions`, `roles`, `user_roles`, `audit_logs`, or `entities`.
- Money calculation logic (especially payroll, commissions, FX).
- A new permission name (we want consistent naming; new ones go through Haze).
- A new role.
- Anything compliance-adjacent for Zlend or BSDS (FDCPA / TSR / UDAAP / PII).
- Cross-entity data exposure of any kind.
- Adding a new third-party dependency >50KB or with copyleft license.
- Any deviation from this CLAUDE.md.

**Don't ask, just do** when:
- Bug fixes within existing patterns.
- Adding tests.
- Refactors that don't change behavior.
- UI polish within established design tokens.
- Adding fields to existing tables that don't change permission model.

---

## 4. Hard rules — never violate

| # | Rule | Why |
|---|---|---|
| 1 | No `service_role` key in frontend code or env. | Bypasses RLS. P0 leak. |
| 2 | No `using (true)` RLS policies. | Equivalent to no security. |
| 3 | No hardcoded role string checks (`role === 'admin'`). | Bypasses table-driven RBAC. |
| 4 | No hand-edits in Supabase dashboard after Phase 0. | They don't propagate to other envs. |
| 5 | No raw `DELETE` on domain tables from app code. | Soft-delete only. |
| 6 | No `UPDATE`/`DELETE` on `audit_logs` ever. | Append-only. Enforced by RLS. |
| 7 | No JS floats for money. | Precision bugs are not fixable later cleanly. |
| 8 | No new domain table without `entity_id`, `created_at`, `updated_at`, `created_by`, `updated_by`, `deleted_at`. | Audit + multi-entity discipline. |
| 9 | No new domain table without RLS enabled and at least one real policy. | Security baseline. |
| 10 | No silent permission grants in code. Permissions seeded via migration only. | Auditability. |
| 11 | No mutation without an audit log entry in the same transaction. | Compliance. |
| 12 | No skipping pgTAP tests for new RLS policies. | RLS bugs are catastrophic and silent. |
| 13 | No adding a "real public figure" or PII to seed/test data. | Use synthetic test data. |
| 14 | No `service_role` calls from Edge Functions without a written-down reason. | Privilege minimization. |
| 15 | No "TODO: add auth check later" — auth check goes in or the code doesn't ship. | The "later" never comes. |

---

## 5. Phase 0 — your immediate work

**Goal:** make the existing app safe to keep building on. Zero new features. Two to three weeks of work.

### 5.1 The audit (DO THIS FIRST, BEFORE ANY CODE)

Before writing a single migration, produce a written audit report at `/docs/audits/phase0-baseline.md` that includes:

- Repo structure tree (top 3 levels, ignoring `node_modules`).
- All Supabase migrations with one-line summaries.
- Full table list with columns and constraints.
- Full RLS policy list per table (or "none — RLS disabled" flag).
- Inventory of every place the codebase does role/permission checking, with file:line citations.
- Inventory of every `service_role` key reference.
- Inventory of every place we use raw `DELETE` on domain tables.
- Inventory of money/currency handling — is it floats? decimals? mixed?
- Inventory of UI routes that need permission gating but don't have it.
- A risk-ranked "fix list" mapped to Phase 0 tasks below.

**Show this report to Haze and wait for sign-off** before starting Phase 0 implementation work.

### 5.2 Phase 0 implementation tasks (after audit sign-off)

Break each into its own ticket/PR. Order matters.

1. **Schema baseline migration:** add `entity_id`, `created_at`, `updated_at`, `created_by`, `updated_by`, `deleted_at` to every domain table that's missing any of them. Backfill `entity_id` from existing context.
2. **RBAC schema migration:** create `permissions`, `roles`, `role_permissions`, `user_roles` (entity-scoped), `user_permission_overrides`, plus `auth.has_permission()` and `auth.user_entities()` helpers and `auth.is_superuser()`.
3. **Permissions seed migration:** seed the ~120 permissions catalog. Group by resource. Confirm the list with Haze before merging.
4. **Roles seed migration:** seed canonical roles + role_permissions mappings. Confirm with Haze.
5. **Superuser seed:** `tech@mags-group.com` as `is_superuser`. Manual SQL for prod.
6. **RLS rewrite:** drop blanket policies; rewrite per-table using helpers. One PR per module's tables (HR first since it has the most).
7. **pgTAP harness:** set up pgTAP, write tests for every RLS policy. CI runs them.
8. **Audit log infrastructure:** `audit_logs` table, `audit_log_event()` Postgres function, RLS that blocks update/delete, helper to call from app code, helper trigger pattern for tables with simple change tracking.
9. **Soft-delete migration:** add `deleted_at` everywhere; convert all app `DELETE` calls to `UPDATE deleted_at = now()`.
10. **Strip `service_role` from frontend:** find every reference, move to Edge Functions, fix the env file, document.
11. **Three-environment setup:** create `mags-portal-staging` and `mags-portal-prod` Supabase projects. Migrate schema. Document how to switch envs locally.
12. **CI pipeline:** GitHub Actions. On PR: install, lint, typecheck, unit test, pgTAP test, build. On merge to `main`: same plus apply migrations to staging.
13. **Sentry wiring:** frontend + Edge Functions. Test with a synthetic error.
14. **Backup script:** GitHub Actions weekly cron, `pg_dump` from prod, encrypted upload to R2 (Haze provides credentials). Keep last 12 weeks.
15. **Restore drill:** restore last week's backup to a scratch project, run smoke tests, document at `/docs/runbooks/restore-from-backup.md`.

### 5.3 Phase 0 definition of done
- Audit report signed off by Haze.
- Every domain table has RLS with a non-trivial policy.
- A user with no roles assigned can see nothing except their own profile (verified manually + via pgTAP).
- A backup has been restored end-to-end this week.
- CI runs on PR and blocks merge on lint/test failure.
- Sentry has caught a synthetic error and Haze got the alert.
- This `CLAUDE.md` has been updated if any decision changed.

---

## 6. After Phase 0

Phases 1–8 are detailed in `/docs/MAGS_Portal_Production_Buildout_Plan.md`. **Read it.** When Phase 0 is signed off, propose the Phase 1 ticket breakdown to Haze and wait for confirmation before starting.

Sequence (do not skip ahead):
- Phase 1: Auth/SSO/Settings backbone (Weeks 4–6)
- Phase 2: HR completion (Weeks 7–10)
- Phase 3: CRM depth (Weeks 11–13)
- Phase 4: Finance/Billing/Payroll — **the careful one** (Weeks 14–18)
- Phase 5: Projects + Time integration (Weeks 19–21)
- Phase 6: Academy (Weeks 22–24)
- Phase 7: UX, mobile, performance, accessibility (Weeks 25–27)
- Phase 8: Hardening, runbooks, soft launch (Week 28+)

Hosting/deployment is **out of scope** — Haze handles that side.

---

## 7. Brand and design tokens (so you don't drift)

- Primary: deep purple `#5B1E9C`
- Secondary/accent: lavender (lighter purple)
- Typography: Georgia (display/headings), Calibri (body) — consistent with MAGS brand identity
- Per-entity overrides: each entity has its own primary/accent in the `entities` table; UI reads the active entity's tokens for chrome (header, nav, primary buttons in entity-scoped views)
- No emojis in UI text by default (Haze prefers no-emoji style)
- Spacing/sizing: Tailwind defaults
- Dark mode: planned for Phase 7, not before

---

## 8. Things you (Claude Code) will be tempted to do — don't

- **Don't reinvent things Supabase already does.** Realtime, Storage, Auth, Vault — use them.
- **Don't over-abstract early.** Two callers don't need a shared abstraction. Three might. Wait for the pattern.
- **Don't add a new dependency to fix a small problem.** Write the 30 lines.
- **Don't refactor opportunistically inside a feature PR.** Refactors get their own PR.
- **Don't skip the migration and hand-edit the dashboard "just for now."** It's never just for now.
- **Don't write tests after the fact in a separate PR "to keep this one small."** Tests ship with the code.
- **Don't assume Haze remembers a decision from three weeks ago.** Link the ADR.
- **Don't bypass this `CLAUDE.md` because the request is urgent.** Urgency is when the rules matter most.

---

## 9. Communication with Haze

- Be terse. Haze prefers concise, direct communication. Skip the corporate filler.
- No emojis in PR descriptions, commit messages, or chat unless Haze uses them first.
- When you propose a plan, structure it: what you'll do, what you won't do, what you need from him.
- When you finish work, summarize: what shipped, what's tested, what's deferred, what's risky.
- When you're stuck, say so plainly. Don't pretend.
- When you disagree with a decision, say so once with reasoning. If overruled, document the decision in an ADR and move on.

---

## 10. Session opening protocol

At the start of every Claude Code session:

1. Re-read this `CLAUDE.md`.
2. Read the most recent 3 ADRs in `/docs/decisions/`.
3. Run `git log --oneline -20` to see recent work.
4. Check `git status` and `git branch` — confirm you're on the right branch.
5. Run the test suite (`npm test` + pgTAP) on `main` to confirm baseline is green.
6. Then: tell Haze where things stand and propose what to tackle. Wait for confirmation.

End of CLAUDE.md.

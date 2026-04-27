# MAGS Portal — Production Buildout Plan

**Owner:** Haze
**Builder:** Solo + Claude Code
**Horizon:** ~28 weeks (≈6.5 months) to v1.0 production
**Superuser:** `tech@mags-group.com`
**Stack baseline:** React + Vite + Supabase (Postgres, Auth, Storage, Realtime, Edge Functions)
**Multi-entity scope:** MAGS, Blackstone (BSCG), Zlend, BSDS, Juva, ZRG

---

## 0. Executive snapshot

### Where you are
HR is ~70% built, every other module is shell + light implementation. Auth exists via Supabase but RBAC is informal, RLS coverage is unknown, multi-entity isolation is implicit not enforced, no SSO, no audit guarantees, no environment separation, no CI/CD, no error tracking, no backup discipline.

### Where you need to be
A multi-entity internal portal that can survive: a hostile employee trying to read another entity's data, a finance person fat-fingering payroll, a Supabase outage, a CRA-class auditor asking "who accessed what when," and one person (you) being away for two weeks.

### The non-negotiables for v1.0
1. **Authoritative RBAC** with permissions enforced at the database layer (RLS), not just in React.
2. **SSO via Google Workspace** with email/password as fallback, MFA required for sensitive roles.
3. **Strict multi-entity isolation** — every domain row carries `entity_id`, every policy scopes by it.
4. **Append-only audit log** that captures every mutation with before/after diff and actor.
5. **Three environments** (dev → staging → prod) with migrations, not click-ops.
6. **Error tracking + structured logging** so you find out about breakage from a tool, not a user.
7. **Tested backup restoration** — not "Supabase has backups," but "I have restored a backup in the last 30 days and it worked."
8. **Compliance-ready data handling** for Zlend/BSDS (debt-settlement adjacent → FDCPA, TSR, UDAAP, PII retention).

### What this plan deliberately avoids
- Microservices, Kubernetes, custom auth servers, GraphQL gateways, event buses.
- Building a full general LMS, full general accounting system, or full general inbox. We build what MAGS actually needs.
- Premature mobile-native apps. Web responsive + PWA covers it.

---

## 1. Architectural decisions to lock in week 1

These are the choices that, if you change them later, cost you weeks. Decide now and write them down.

### 1.1 RBAC model — table-driven, not enum-driven

Drop any hardcoded `if (user.role === 'admin')` patterns. Move to:

- **`permissions`** — atomic, named like `resource:action` (e.g. `contracts:create`, `payroll:view`, `employees:edit_salary`). Seed list lives in a migration so it's versioned.
- **`roles`** — named bundles (e.g. `hr_manager`, `finance_lead`, `bd_rep`, `viewer_only`).
- **`role_permissions`** — many-to-many.
- **`user_roles`** — assigns roles to users, **optionally scoped to an `entity_id`**. A finance lead at MAGS is not a finance lead at Zlend.
- **`user_permission_overrides`** — rare per-user grants/denies, audited.

Superuser handling: a single boolean `is_superuser` on the `employees`/`profiles` row, granted only to `tech@mags-group.com`. Superuser bypasses all permission checks but is **still audited**. Every action it takes is logged with a `superuser_action: true` flag.

### 1.2 Row-Level Security is the security boundary

Rule: **no domain table is reachable from the client without an RLS policy.** App-layer checks are belt-and-braces, not the wall. For each domain table you write a policy template:

- `SELECT`: user is superuser OR user has `<resource>:view` permission AND `entity_id` is in the set of entities the user has a role at.
- `INSERT`/`UPDATE`/`DELETE`: same pattern with the matching action permission.
- For self-service tables (own leave requests, own timesheets), add a `user_id = auth.uid()` clause as a separate, additive policy.

Write a Postgres helper function `auth.has_permission(perm text, entity uuid)` that the policies call. Avoid duplicating logic in every policy.

### 1.3 SSO + MFA

- **Primary:** Google Workspace OAuth via Supabase Auth, restricted to the `mags-group.com` domain (and any sister-entity domains you own). Configure the hosted domain (`hd`) parameter so randoms with Gmail accounts can't sign in.
- **Fallback:** email + password for contractors and external auditors who don't have a `mags-group.com` account, gated by admin invite only.
- **MFA:** required for any role with `payroll:*`, `finance:*`, `admin:*`, `employees:edit_salary`, or `is_superuser`. Supabase Auth supports TOTP — turn it on, write a guard on the React side that blocks privileged routes if `aal !== 'aal2'`.
- **Session policy:** 12h sliding for normal roles, 4h for sensitive roles, force re-auth (not just refresh) for any payroll mutation.

### 1.4 Multi-entity discipline

The architectural sin to avoid: queries that "happen to" return only the right entity's rows because the UI passes a filter. The rule:

- Every domain table has `entity_id uuid not null references entities(id)`.
- RLS clauses always scope by `entity_id IN (auth.user_entities())`.
- The frontend keeps a `currentEntityId` in a context and an `EntitySwitcher` in the header. Switching entity refreshes data; it does not just filter what's already loaded.
- Cross-entity reports (e.g. "consolidated P&L across all entities") require the `reports:cross_entity` permission and a separate aggregation path.

### 1.5 Environments and migrations

- **Three Supabase projects:** `mags-portal-dev`, `mags-portal-staging`, `mags-portal-prod`. Different URLs, different anon keys, different DBs. Never test in prod.
- **Migrations only via Supabase CLI** (`supabase db diff`, `supabase migration new`). Hand-edits in the Supabase dashboard are forbidden after week 1 — they don't propagate.
- **Branch strategy:** trunk-based. `main` deploys to staging on merge. A tagged release deploys to prod. Hotfixes go via a `hotfix/*` branch directly to prod with a follow-up merge to main.

### 1.6 Hosting and ops

- **Frontend:** Vercel or Netlify. Either works; pick Vercel for tighter Next.js integration if you migrate, Netlify for simpler SPA. Free tier covers you for now.
- **Edge Functions:** Supabase Edge Functions for webhooks, scheduled jobs, server-side integrations (Gmail send, Resend, Stripe if added).
- **Email sending:** Resend. Cheap, reliable, has a React-friendly template SDK.
- **Error tracking:** Sentry (free tier is enough).
- **Logs:** Logflare (Supabase native) or Axiom for app/edge logs. Keep 30 days minimum.
- **Uptime:** Better Stack or UptimeRobot ping on `/healthz`.
- **Backups:** Supabase daily backups + a weekly `pg_dump` to encrypted S3/R2 (your hands-on copy). Test restore monthly.

### 1.7 Compliance footprint

You operate businesses adjacent to debt-settlement (Zlend, BSDS) and across Jordan/USA/UAE. Bake in from day 1:

- **PII fields** are tagged in a `column_classification` table — `public`, `internal`, `pii`, `sensitive_pii`, `financial`. Reports/exports filter by classification + role.
- **Right-to-erasure** path: a soft-delete + 30-day hard-delete job. Don't `DELETE` from `employees` directly anywhere in app code.
- **Data residency:** pick a Supabase region close to your primary user base (Frankfurt or AWS-Bahrain if available; otherwise EU-West) and document it.
- **Compliance training tracking** lives in Academy and feeds Issues auto-escalation (you already do this for Zlend/BSDS — formalize the rule engine).
- **Retention policy:** documented per data class. Audit logs 7 years (financial), HR records 7 years post-termination, marketing leads 2 years.

---

## 2. Phased build plan

Each phase ends with a tagged release and a working staging environment. Each phase has a "definition of done" — don't move on without it.

### Phase 0 — Foundation hardening (Weeks 1–3)

**Goal:** make the existing app safe to keep building on. No new features.

**Tasks**
- [ ] Audit every existing table; ensure `entity_id`, `created_at`, `updated_at`, `created_by`, `updated_by` columns exist.
- [ ] Write the RBAC schema migration (`permissions`, `roles`, `role_permissions`, `user_roles`, `user_permission_overrides`).
- [ ] Seed permissions catalog (target ~120 permissions across modules — easier to merge later than split).
- [ ] Seed canonical roles: `superuser`, `admin`, `hr_manager`, `hr_associate`, `finance_lead`, `finance_associate`, `bd_lead`, `bd_rep`, `manager`, `employee`, `viewer`, `external_auditor`.
- [ ] Write `auth.has_permission(perm, entity)` SQL helper + `auth.user_entities()`.
- [ ] Drop blanket `using (true)` policies; rewrite RLS for every table using the helpers.
- [ ] Stand up dev/staging/prod Supabase projects. Migrate schema to all three.
- [ ] Set up the repo: `.env.example`, environment-aware Supabase client, GitHub Actions for lint/test/build/deploy.
- [ ] Wire Sentry (frontend + edge functions).
- [ ] Wire structured logging in edge functions (Pino or similar) → Logflare.
- [ ] Backup script: weekly `pg_dump` cron via GitHub Actions, encrypted upload to R2.
- [ ] Restoration drill: restore last week's backup to a scratch project, smoke-test, document.
- [ ] Replace any `service_role` key usage from the frontend (must be zero) with edge functions.
- [ ] Convert all destructive `DELETE` calls in app code to soft-delete via `deleted_at`.

**Definition of done**
- Every table has RLS with a real policy.
- A user with no roles assigned can see nothing except their own profile.
- A backup has been restored end-to-end in the last 7 days.
- CI runs on PR and blocks merge on lint/test failure.
- Sentry has caught at least one synthetic error and you got the alert.

### Phase 1 — Auth, SSO, settings backbone (Weeks 4–6)

**Goal:** the security layer and the place you configure everything.

**Tasks**
- [ ] Configure Google Workspace OAuth in Supabase Auth, lock to `mags-group.com` HD.
- [ ] Enable TOTP MFA. Add enrollment flow in user settings.
- [ ] AAL2 guard on sensitive routes (HOC + RLS double-check).
- [ ] Build `/admin/users` real CRUD: invite via email, assign roles, scope roles to entities, deactivate (soft-delete + revoke tokens).
- [ ] Build `/admin/permissions` matrix UI: roles × permissions, toggle cells, audit each change.
- [ ] Build `/admin/companies` CRUD for entities, divisions, locations. Per-entity branding (logo, primary/accent colors), default currency, governing law, fiscal year start, address, registration numbers.
- [ ] Build `/admin/integrations`: Gmail, Calendar, Drive, Slack OAuth connections (per-user + per-entity). Encrypted token storage.
- [ ] Build `/admin/feature-flags`: simple table-driven flags (`flag_name`, `enabled`, `entity_id?`, `role?`). Cache in app for 60s.
- [ ] Build `/admin/notifications/rules`: which event types trigger which channels (in-app, email, Slack) for which roles.
- [ ] Build `/settings/profile`: name, photo, phone, language, timezone.
- [ ] Build `/settings/security`: change password, MFA enroll/reset, active sessions, sign out everywhere.
- [ ] Build `/settings/notifications`: per-channel preferences.
- [ ] Build `/settings/appearance`: theme (light/dark/system), density, sidebar layout.
- [ ] Audit log viewer in `/admin/audit`: filter by actor, resource, action, entity, date range; JSON diff viewer; CSV export gated by `audit:export`.
- [ ] Email service via Resend; templated emails (invite, password reset, MFA reset, notification digest).

**Definition of done**
- A new hire can be invited, sign in with Google, get assigned a role scoped to their entity, and see exactly what their role permits — no more, no less.
- Superuser can flip any feature flag and see the change reflected in <60s.
- Every mutation in the admin pages writes to `audit_logs`.

### Phase 2 — HR completion (Weeks 7–10)

**Goal:** finish HR end-to-end so it's the model for every other module.

**Tasks**
- [ ] Recruitment: job postings (linked to existing 10 you've built), applicant tracking pipeline (sourced → screen → interview → offer → hired/rejected), candidate profiles, interview scheduling via Calendar integration.
- [ ] Performance: review cycles (annual/quarterly), goals/OKRs per employee, 1:1 notes (manager-private), 360 feedback (anonymized aggregation).
- [ ] Compensation history: salary changes log on `contracts` (already partial — make it append-only with effective dates), bonus tracking, equity if applicable.
- [ ] Assets: laptops/phones/SIMs assigned to employees, lifecycle (issued → in-use → returned → retired), serial numbers, value, depreciation hook into Finance later.
- [ ] Trainings: required compliance trainings per role/entity (FDCPA/TSR/UDAAP for Zlend/BSDS, anti-bribery for all, data protection for all). Auto-create Issues when overdue.
- [ ] PDF generation: contracts, offer letters, clearance certificates, employment verification letters. Use `pdf-lib` or React-PDF in an edge function. Templated per entity (logo, governing law, signature blocks).
- [ ] DocuSign-style e-sign flow for contracts: send → recipient signs in-portal or via emailed link → store signed PDF + audit trail → mark contract `active`.
- [ ] Bulk operations: bulk import employees (CSV with validation + dry-run), bulk role assignment, bulk training assignment.
- [ ] HR analytics: headcount over time, turnover rate, time-to-hire, time-to-clearance, leave utilization, by entity/division.
- [ ] Notifications: birthdays, work anniversaries, contract expiry T-30/T-7, training overdue, leave approval pending.

**Definition of done**
- A new hire flow runs end-to-end inside the portal: posting → applicant → offer → e-signed contract → onboarding checklist → first-day clearance items → first-day training assignments.
- Offboarding flow runs end-to-end: termination intent → clearance kicked off → exit interview → final pay calculation → certificate issued → access revoked.

### Phase 3 — CRM depth (Weeks 11–13)

**Goal:** make CRM useful enough to actually run BD on, not just a contact list.

**Tasks**
- [ ] Per-entity pipeline configuration: stages, win/loss reasons, required fields per stage.
- [ ] Deal/opportunity object distinct from contact: amount, currency, probability, expected close, products/services.
- [ ] Activity timeline on contacts and deals: calls, emails (auto-logged from Gmail integration via Edge Function + Gmail API), meetings (from Calendar), notes, tasks.
- [ ] Email logging: filter rule pulls emails to/from contact addresses into the timeline. Two-way (send from CRM via Gmail).
- [ ] Lead scoring: rule-based first (e.g. +10 if title contains "CEO", +20 if revenue > $5M), surface as `score` field, sort/filter by it.
- [ ] Quotes/proposals: line items, tax (VAT for Jordan, sales tax for Florida), discounts, e-sign, convert won quote → invoice in Billing.
- [ ] Reports: pipeline value by stage, conversion rate by source, sales rep leaderboard, aging deals, lost-reason analysis.
- [ ] Web-to-lead form (public, captcha-protected, written to CRM with source tagging).
- [ ] Duplicate detection on contact create (fuzzy match on email + name + company).

**Definition of done**
- A BD rep can run their entire workday without leaving the portal except for actually picking up the phone.
- Email sent from Gmail to a known contact appears in the CRM timeline within 60s.

### Phase 4 — Finance, Billing, Payroll (Weeks 14–18) — *the careful one*

**Goal:** real money math. Slow down here. Triple-check.

**Pre-work (week 14):** decide whether you're building "lightweight in-house" or integrating with a real accounting system (QuickBooks Online, Zoho Books, Odoo). Recommendation: **integrate, don't replace.** Build Finance as the operational layer (expenses, commissions, internal P&L), push journal entries to the accounting system of record per entity. You already know Odoo from the certification work — that's a strong candidate for at least MAGS.

**Tasks (assuming integrate-don't-replace path)**
- [ ] Chart of accounts mapping: per entity, map operational events (invoice paid, expense approved, salary disbursed) to GL accounts in the external system.
- [ ] Multi-currency: every monetary column has `amount` + `currency` + `fx_rate_to_base` + `base_amount`. FX rates pulled daily from a reliable feed (ECB or open exchangerates) and cached in `fx_rates` table.
- [ ] Expenses: submit (with receipt upload), category, project tag, approval workflow (manager → finance), reimbursement status, export to accounting.
- [ ] Commissions: rules per role/entity (e.g. BD rep gets 10% of closed deal first month, 5% recurring), automatic calculation when a CRM deal moves to `closed-won` AND invoice is `paid`. Adjustments + clawbacks logged.
- [ ] Payroll: gross-to-net per jurisdiction. Jordan (income tax brackets, social security 7.5% employee / 14.25% employer, vocational training fund), USA-Florida (federal withholding, FICA, no state income tax), UAE (no income tax, end-of-service gratuity per labor law). One ruleset per `governing_law`, versioned. Output: pay stubs (PDF, multilingual), bank file (CSV per jurisdiction), GL entries.
- [ ] Invoicing (you have the lifecycle): line items, tax, recurring schedule, dunning emails, payment links (Stripe + bank-transfer instructions per entity), partial payments, credit notes.
- [ ] Customer portal (limited): clients can view their invoices, download PDFs, see payment status. Magic-link auth, no full account.
- [ ] Reports: P&L (real-time vs accounting), cash flow projection (12 weeks), AR aging, AP aging (if you track payables), commission liabilities, payroll forecasts.
- [ ] Approval thresholds: any expense > X requires senior approval; any payroll run requires two-person approval (segregation of duties).

**Definition of done**
- A full month-end close runs in the portal: revenue confirmed, expenses approved, commissions calculated, payroll run, all journal entries pushed to accounting, P&L matches accounting system within rounding.
- Two-person rule enforced on payroll. Solo-attempt is blocked at the DB level via a transition guard, not just UI.

### Phase 5 — Projects + Time integration (Weeks 19–21)

**Goal:** make project work billable and forecastable.

**Tasks**
- [ ] Project budgets: estimated hours, estimated cost, billable rate per role/employee. Variance tracking (estimated vs actual).
- [ ] Time tracking on tasks (the existing `Time` page is operational reference; add a separate timer on Kanban cards). Timer starts/pauses, manual entries, weekly approval by manager.
- [ ] Timesheets feed: into payroll (hourly contractors), into client invoices (T&M projects), into utilization reports.
- [ ] Project templates: clone-with-adjustments for repeated work (e.g. "standard branding engagement" template).
- [ ] Gantt view (read-only first, drag-to-edit later — easy to over-build).
- [ ] Resource allocation: who's working on what next 4 weeks; flag overallocations (>40h/week assigned).
- [ ] Capacity dashboard for managers.

**Definition of done**
- A client engagement runs entirely in the portal: project created from template → tasks assigned → time tracked → invoice generated from billable hours → paid → margin calculated.

### Phase 6 — Academy (Weeks 22–24)

**Goal:** internal LMS lean enough to actually maintain.

**Tasks**
- [ ] Course/module/lesson schema. Lessons can be: rich text, video (Mux or Cloudflare Stream — don't host video yourself), PDF, external link, quiz.
- [ ] Quiz engine: MCQ + short answer + drag-match. Pass threshold per quiz.
- [ ] Progress tracking: per user per lesson, time spent, completion %, score.
- [ ] Certifications: course → cert with expiry date. Auto-create Issue if expired and required.
- [ ] Required-training assignments: by role, entity, or individual. Due dates. Reminder emails T-30/T-14/T-7/T-1, then auto-escalation to manager.
- [ ] SOP library: separate from courses, versioned (semver-style), acknowledgement tracking ("read and understood").
- [ ] Compliance content seeded: FDCPA, TSR, UDAAP, anti-bribery, data protection (GDPR-lite), Jordan labor law basics, Florida employment basics, UAE labor law basics.
- [ ] Recorded sessions: simple Mux/Cloudflare Stream upload + organize by topic.

**Definition of done**
- A Zlend new hire can complete all required compliance trainings inside the portal and the system can prove it (certificate, timestamp, score, IP) to an external auditor.

### Phase 7 — UX, mobile, performance, accessibility (Weeks 25–27)

**Goal:** make it not feel like an internal tool.

**Tasks**
- [ ] Mobile responsive audit: every page works on 360px wide. Bottom nav on mobile, side nav on desktop.
- [ ] PWA: installable, offline shell for read-only views (notifications, schedule, contacts).
- [ ] Performance: Lighthouse run on every key page, target ≥90 perf on broadband. React Query for caching. Pagination/virtualization on every table > 50 rows. Image optimization (Supabase Image Transformation).
- [ ] Empty states, loading states, error states on every list and detail view. No infinite spinners with no message.
- [ ] Onboarding tour for new users (intro.js or custom). Skippable. Resumable.
- [ ] Keyboard shortcuts (cmd-k command palette is a nice payoff here).
- [ ] Accessibility: WCAG 2.1 AA target. Run axe on every page. Real focus management on modals. Color contrast on the deep purple brand (5B1E9C ratios fine on white but check on lavender backgrounds).
- [ ] i18n scaffolding (English + Arabic). Don't translate everything — translate user-facing employee-self-service screens (timesheet, leave, profile, payslip, training).
- [ ] Print stylesheets for: invoices, pay stubs, certificates, contracts.

**Definition of done**
- Every primary flow works on a phone. Every page passes axe with zero critical issues. P75 time-to-interactive < 2.5s on broadband.

### Phase 8 — Hardening, launch prep, runbooks (Weeks 28+)

**Goal:** the boring grown-up stuff that keeps you employed.

**Tasks**
- [ ] Pen test (DIY first with OWASP ZAP + manual review of auth flows; budget $3–8k for a third-party retest if budget allows).
- [ ] Load test critical endpoints (k6 or Artillery). Target: 100 concurrent users without degradation.
- [ ] Disaster recovery runbook: prod is down, what do I do? Step-by-step. Rehearse it.
- [ ] Backup/restore drill: monthly cadence, documented, signed off.
- [ ] Incident response: who's on call (just you for now), how do you communicate to users (status page — Better Stack has one), post-mortem template.
- [ ] Data export: every user can export their own data (GDPR-style). Admin can export per-entity.
- [ ] Data deletion: GDPR-style erasure flow that respects retention requirements (e.g. financial records can't be deleted for 7 years, but PII fields can be redacted).
- [ ] User-facing documentation: short Loom-style walkthroughs per module + a written manual.
- [ ] Admin runbooks: how to add an entity, how to onboard a new role, how to handle a permissions escalation request.
- [ ] Security policies: written. Acceptable use, password policy, incident reporting, vendor management. These exist for compliance audits, not just for show.
- [ ] Soft launch: one entity (MAGS) goes live first. Two weeks of bug-fixing. Then roll out remaining entities.

**Definition of done**
- You are comfortable taking a 10-day vacation with phone off.

---

## 3. Cross-cutting concerns (run throughout, not at the end)

### 3.1 Testing strategy for a solo dev with Claude Code

You will not write a thousand unit tests. Don't pretend. Instead:

- **Vitest unit tests** on: pure utility functions (currency math, date math, payroll calculation, RBAC helpers, validation). High value, easy to write, easy for Claude Code to generate.
- **Playwright E2E tests** on: 10–15 *critical* user journeys. Login → role gate → primary action. Login as superuser. Invite user. Create contract → e-sign. Submit timesheet → approve. Run payroll. Send invoice. These run on every PR.
- **Postgres tests via pgTAP** on: RLS policies. This is the highest-leverage testing you can do. Write a test for every policy that asserts: a user *with* the permission can read; a user *without* it cannot; a user with the permission for entity A cannot read entity B's rows. Run on every PR.
- **No tests** for: pixel-level UI, animation, third-party library wrappers. Diminishing returns.

### 3.2 Working effectively with Claude Code

You're solo with an AI partner — your bottleneck is review, not generation.

- **Plan in tickets, not features.** Each ticket = one PR = one Claude Code session. "Build CRM" is not a ticket. "Add `deals` table with migration, RLS, and TypeScript types generated" is.
- **Definition of done in the ticket.** Including: schema migrations idempotent, RLS policies present, pgTAP test added, E2E test added if it's a critical path, audit log entry present, no `service_role` key in frontend, Sentry-tested.
- **Review every diff.** AI-generated code drifts. Read every line. Especially: SQL, RLS, anything with money math, anything with permission checks.
- **Write down architectural decisions in `/docs/decisions/`** as ADRs (one markdown file per decision, dated). Hand these to Claude Code at the start of relevant sessions so it doesn't reinvent.
- **Keep a `CLAUDE.md` at repo root** with: stack, conventions, commands, what's special about this codebase (multi-entity, RLS-heavy, audit-mandatory). Claude Code reads it automatically.

### 3.3 Documentation discipline

Three docs that pay for themselves:
- **`/docs/architecture.md`** — 2 pages, updated quarterly. The "if I forget how this works, where do I look" doc.
- **`/docs/decisions/*.md`** — one ADR per non-obvious choice.
- **`/docs/runbooks/*.md`** — one per operational scenario (deploy, rollback, restore backup, rotate Supabase keys, handle a locked-out user, payroll month-end close).

### 3.4 Observability

You can't fix what you don't see. Minimum bar:
- Sentry: every uncaught exception, frontend + edge functions.
- Logflare/Axiom: structured logs from edge functions.
- Supabase dashboard: query performance for top 20 slow queries.
- Posthog (free tier): product analytics — which features get used, which don't. Drives prioritization.
- A weekly self-emailed digest: error count, top slow endpoints, MAU per entity.

### 3.5 Security practices baked in

- All secrets in Supabase Vault or platform env vars. Zero secrets in code or `.env` committed.
- Dependabot or Renovate on for automated dependency updates.
- `npm audit` failing the build on high-severity vulns.
- CSP headers, HSTS, secure cookies, SameSite=Strict for the session cookie.
- Rate limiting on auth endpoints (Supabase has built-in; configure thresholds).
- File upload restrictions: MIME sniffing on the edge, max size enforced, antivirus scan via ClamAV in edge function for high-risk uploads (resumes, signed contracts).

---

## 4. Risks and how to defuse them

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Refactoring auth across 8 modules in month 4 | High if you skip Phase 0 | Multi-week delay | **Don't skip Phase 0.** Lock RBAC + RLS first. |
| Multi-entity data leak (entity A sees entity B) | Medium | Catastrophic (legal + trust) | RLS + pgTAP tests on every policy. Manual leak test in staging before each release. |
| Payroll bug pays the wrong amount | Medium | Severe (legal + trust) | Two-person rule, dry-run mode, gross-to-net unit tests per jurisdiction with known cases. |
| Solo founder bus factor | Always | High | Documentation discipline. ADRs. Runbooks. Could a senior dev pick up the codebase in a week? |
| Scope creep ("can we also add X?") | Very high | Schedule slip | Anything not in this plan goes to a backlog. Reviewed quarterly, not midstream. |
| Supabase outage | Low (per year) | Hours of downtime | Status page subscription. Runbook for "Supabase is down" (mostly: communicate, wait, don't panic-migrate). Backups in independent storage (R2). |
| AI-generated code with a subtle RBAC bypass | Medium | Severe | pgTAP RLS tests on every policy. Code review every diff. Threat-model new endpoints. |
| Compliance audit (Zlend/BSDS) finding gaps | Medium | Business-existential | Audit log, retention policy, training tracking, access reviews quarterly. Phase 1 + Phase 6 cover this. |
| Burnout solo over 6 months | High | Plan slips | Phase boundaries are also rest checkpoints. Take a real week off after Phase 1, Phase 4, Phase 7. |

---

## 5. What v1.0 looks like (the picture in your head)

When you ship v1.0:

- A new MAGS hire receives a Google Workspace email, signs in once with SSO + MFA, sees only what their role at MAGS permits, and can do their entire first-day onboarding in the portal.
- A BD rep at Blackstone runs their pipeline, sends quotes, and converts won deals to invoices without ever opening another tab.
- The HR manager runs month-end payroll across three currencies and three jurisdictions, with a second approver and full audit trail.
- The superuser (you, `tech@mags-group.com`) can flip any feature flag, see every action, and recover from any single-user mistake.
- An auditor showing up unannounced for Zlend can be given read-only access scoped to their entity for 30 days, see complete training records and access logs, and leave satisfied.
- You take a vacation. Things keep working. The phone doesn't ring.

That's prod-ready.

---

## 6. Immediate next moves (this week)

1. Read this whole document once. Sleep on it.
2. Decide: integrate-with-Odoo for accounting, or in-house? (My recommendation: integrate.)
3. Stand up the three Supabase projects (dev/staging/prod).
4. Create the GitHub repo if not already, configure branch protection on `main`.
5. Write `CLAUDE.md` at repo root with conventions.
6. Write the first three ADRs: RBAC model, multi-entity isolation, environment topology.
7. Open the Phase 0 tickets in your issue tracker (Linear/GitHub Projects/your own Projects module — eat your dog food).
8. Start Phase 0 Monday.

You've got this. The hard part isn't building any one piece — it's holding the discipline to do Phase 0 properly when you're itching to ship features. Don't skip it.
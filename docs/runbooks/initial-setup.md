# Runbook — Initial setup (one-time)

> **Scope:** provisioning a new MAGS Portal environment from an empty state. This is the only context in which Supabase dashboard edits are permitted (CLAUDE.md §2.6 forbids dashboard edits *after* Phase 0 setup).
>
> **Audience:** Haze, or any future engineer bringing up `mags-portal-dev` / `mags-portal-staging` / `mags-portal-prod`.
>
> **Replaces:** the deleted `setup.sh` script. That script asked the operator to paste a Supabase service-role key and a GitHub PAT into a shell file in the repo — see `docs/audits/phase0-baseline.md` §6 for the audit finding. None of the steps below require pasting credentials into source-controlled files.

---

## 0. Prerequisites

- Node.js 20+ and npm.
- Git.
- A GitHub account with permission to push to `MagsTechnologies/mags-erp` (or to create a fork / new repo).
- A Supabase account with permission to create new projects.
- (Optional but recommended) `gh` GitHub CLI for creating PRs from the terminal: <https://cli.github.com/>.
- (Optional, used in later phases) `supabase` CLI for migrations: <https://supabase.com/docs/guides/local-development/cli/getting-started>.

---

## 1. Repository

If the repo already exists on GitHub, skip to step 2.

```sh
# Option A — gh CLI
gh repo create MagsTechnologies/mags-erp --private --source=. --push

# Option B — web UI
# Create empty repo at https://github.com/new, then:
git remote add origin https://github.com/MagsTechnologies/mags-erp.git
git push -u origin main
```

Do **not** put a Personal Access Token in a shell script or environment file in the repo. If you need the credential in your shell, use `gh auth login` (it stores the token in the OS keychain).

---

## 2. Supabase project

1. Create a new project at <https://supabase.com/dashboard/projects>. Pick the region closest to your primary user base (Frankfurt or AWS-Bahrain — see buildout plan §1.7).
2. Wait for provisioning (~2 min).
3. From the project dashboard, note:
   - **Project URL** (Settings → API → Project URL)
   - **Anon / publishable key** (Settings → API → anon `public`)
   - **Service-role key** — *do not* copy this anywhere except into a password manager. It is never written to the repo.

> **Phase 0 §5.2 task #11** will create three Supabase projects (`mags-portal-dev` / `staging` / `prod`). Until that ticket lands, run all three off one project at your own risk and document which env you're working in.

---

## 3. Schema

> **Temporary** — until Phase 0 §5.2 #11 (three envs) and the Supabase CLI migration workflow are wired up, schema is applied from the Supabase SQL editor.

Run, in order:

1. `supabase/schema.sql` — full baseline.
2. `supabase/migrations/001_shifts_settings_audit.sql`
3. `supabase/migrations/002_fix_handle_new_user.sql`
4. `supabase/migrations/003_hr_system_phase1.sql`
5. `supabase/migrations/004_hr_system_phase2_seeds.sql`
6. `supabase/migrations/005_hr_system_phase4_contracts_storage.sql`
7. `supabase/migrations/006_hr_system_phase5_documents_storage.sql`
8. `supabase/migrations/007_hr_system_phase6_clearance_storage.sql`
9. `supabase/migrations/008_hr_system_phase9_notifications.sql`

Each file is idempotent. Re-running on an existing project is safe.

> The `phase0-baseline.md` audit flagged that the baseline RLS in `schema.sql` uses `using (true)` SELECT policies on 30 tables (Hard Rule #2 violation). PR-B onward will replace these. **Do not put real production data into the database until that work has merged.**

---

## 4. Storage buckets

Migrations 005 / 006 / 007 create the `contracts`, `employee-documents`, and `clearance-certificates` buckets with PDF-only restrictions. No manual click required.

---

## 5. First admin user

Until Phase 0 §5.2 #5 introduces an `is_superuser` boolean and Phase 1 brings Google Workspace SSO, the bootstrap admin is an email/password user with `profiles.is_admin = true`.

1. Supabase Dashboard → Authentication → Users → **Add user**.
   - Email: `tech@mags-group.com` (the eventual superuser identity per CLAUDE.md §1).
   - Password: generate a strong one and store in your password manager. Do not type it into a shell file.
   - Check "Auto Confirm User" so the email-verification step is skipped.
2. Copy the new user's `auth.users.id`.
3. Open the SQL editor and run:

   ```sql
   -- Profile row, with admin flag.
   INSERT INTO profiles (id, email, full_name, is_admin)
   VALUES ('<auth.users.id>', 'tech@mags-group.com', 'Haze (superuser)', true)
   ON CONFLICT (id) DO UPDATE SET is_admin = true, full_name = EXCLUDED.full_name;

   -- Matching employees row so HR / RBAC helpers resolve.
   INSERT INTO employees (
     user_id, first_name, last_name, email, job_title, status, role, entity
   )
   VALUES (
     '<auth.users.id>', 'Haze', 'Superuser',
     'tech@mags-group.com', 'Founder',
     'active', 'admin', 'mags'
   )
   ON CONFLICT (email) DO UPDATE
     SET user_id = EXCLUDED.user_id, role = 'admin', entity = 'mags';
   ```

4. Sign in at <http://localhost:5173> (or your dev URL) to confirm.

> **No service-role key required.** All three steps above use the dashboard UI and the SQL editor. If a future bootstrap step *does* require the service-role key, it lives in a Supabase Edge Function with a one-shot bootstrap token — not in a shell script.

---

## 6. Local environment files

Create `.env.development` (gitignored) by copying `.env.example`:

```sh
cp .env.example .env.development
```

Fill in:

```ini
VITE_SUPABASE_URL=<project URL from step 2>
VITE_SUPABASE_ANON_KEY=<anon key from step 2>
VITE_SUPABASE_STORAGE_BUCKET=files
```

> **Never** put `service_role` in a `VITE_*` variable. Vite bakes every `VITE_*` into the bundle that ships to browsers. The audit (`phase0-baseline.md` §6) verified no `service_role` references exist in `src/`, `scripts/`, or env files today — keep it that way.

---

## 7. Run the app

```sh
npm install
npm run dev
```

App boots at `http://localhost:5173` (or the next free port). Sign in with the admin user from step 5.

---

## 8. After-setup checklist

- [ ] Service-role key from this project is in the password manager and **nowhere else** (no shell history, no `.env*`, no notes app, no Slack DM).
- [ ] `git status` shows no `.env*` files staged.
- [ ] `grep -r service_role .` (or `Grep` in Claude Code) returns only references in CLAUDE.md, the audit report, and the rotation runbook.
- [ ] If you pasted a service-role key into any shell during this setup, run [`rotate-supabase-service-role-key.md`](rotate-supabase-service-role-key.md) before bringing real users onto the project.

---

## Open follow-ups (tracked in Phase 0)

- §5.2 #11 — three-environment setup. Once `mags-portal-staging` and `mags-portal-prod` exist, this runbook is replaced by the migration / CI flow for those envs.
- §5.2 #5 — superuser seed. Once `is_superuser` boolean exists on `employees`/`profiles`, step 5 above flips from `is_admin = true` to `is_superuser = true`.
- §5.2 #2 — RBAC schema. Once `permissions` / `roles` / `user_roles` tables and `auth.has_permission()` exist, the `role = 'admin'` enum write in step 5 is replaced by a `user_roles` insert with the `superuser` role.

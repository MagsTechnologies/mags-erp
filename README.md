# MAGS ERP

React 19 + Vite 8 + Supabase + Zustand + Tailwind v4 employee portal for MAGS Group. Modules: HR (home/timesheet/leave/shifts/org/announcements/history), Projects+Kanban, CRM, Finance, Billing, Admin.

## Environments

| File                  | `VITE_DEMO_MODE` | Purpose                             |
|-----------------------|------------------|-------------------------------------|
| `.env.development`    | `true`           | Local `npm run dev` — demo fallback |
| `.env.production`     | `false`          | `npm run build` for Hostinger       |

All demo fallbacks (passwords `demo`/`mags2024`, DEMO_* arrays) are gated by `isDemoMode` in `src/lib/config.js`. In production builds, only Supabase auth works and empty tables show proper empty states.

## Local development

```
npm install
npm run dev
```

## Database setup (one-time)

1. Create a Supabase project, copy URL + anon key into `.env.production`.
2. Supabase SQL editor → run `supabase/schema.sql` in full.
3. Supabase SQL editor → run `supabase/migrations/001_shifts_settings_audit.sql`.
4. Supabase → Storage → create a public or private bucket named `files` and enable RLS.
5. Seed the first admin manually:
   - Auth → Users → Invite user → create admin@your-domain.com.
   - SQL editor:
     ```sql
     INSERT INTO profiles (id, email, full_name, is_admin)
     VALUES ('<auth.users.id>', 'admin@your-domain.com', 'Admin', true);
     INSERT INTO employees (user_id, first_name, last_name, email, job_title, status)
     VALUES ('<auth.users.id>', 'Admin', 'User', 'admin@your-domain.com', 'Administrator', 'active');
     ```
6. (Optional) Seed default `roles` and `permissions` for the permissions matrix to become useful.

## Build for Hostinger

```
npm run build
```

The `dist/` folder is what gets uploaded. `public/.htaccess` is copied verbatim into `dist/` and provides:
- SPA fallback (all unknown routes return `index.html`)
- Security headers (X-Frame-Options, X-Content-Type-Options, Referrer-Policy, Permissions-Policy)
- Aggressive caching of hashed assets, zero caching of `index.html`
- Gzip compression

**Upload steps**:
1. `npm run build` (env baked in at build time — rebuild + re-upload when Supabase URL/key changes).
2. Hostinger File Manager → delete old contents of `public_html/`.
3. Upload `dist/*` (including `.htaccess`) to `public_html/`.
4. Supabase dashboard → Authentication → URL Configuration → add Hostinger domain to **Site URL** and **Additional Redirect URLs**. Force HTTPS.

## Adding employees in production

There are two supported flows (no CSV importer):

**A. Admin UI → Add Employee (no auth user)** — creates an employees row. The employee can't log in yet. Link to an auth user later by having them sign up with the same email (the `user_id` will be filled by a future trigger, or manually via SQL).

**B. Supabase dashboard → Auth → Invite user** — sends a signup email. Then match the resulting `auth.users.id` to an `employees.user_id` via SQL.

For a one-click flow (Admin → creates auth user via edge function) you need to deploy `supabase/functions/admin-create-user/` (not included in this repo yet) with the service role key as a secret.

## Pre-deploy smoke test

Run locally with `VITE_DEMO_MODE=false npm run dev` and verify:

1. `/login` loads, password `demo` is rejected, real Supabase credentials work.
2. Home shows real recent activity from `audit_log`.
3. Timesheet clock-in persists after refresh.
4. Leave submit appears in History.
5. Projects: create project → kanban columns auto-seeded; create card, move column.
6. CRM: create contact, add note + activity — all persist.
7. Billing: create draft invoice → mark sent → record payment → status `paid`.
8. Finance Overview: numbers reflect the seeded invoice + a seeded expense.
9. Admin → Audit: shows entries for the above.
10. Hard refresh on `/projects`, `/finance`, `/admin` → no 404 (confirms `.htaccess` SPA fallback in prod).

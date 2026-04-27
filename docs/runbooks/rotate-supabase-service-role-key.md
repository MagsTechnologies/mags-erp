# Runbook — Rotate Supabase service-role key

> **When to run this:** suspected exposure (a key was pasted into a shell, file, chat, screenshot, or screen share); periodic rotation (recommend every 90 days); after an engineer with key access leaves; or as a precaution after touching any code path that handled the key.
>
> **Time:** ~10 minutes per environment. Most of that is updating the secret in every place that uses it.
>
> **Audience:** any engineer with Supabase project owner access. Today, that is Haze.
>
> **Why this exists:** the deleted `setup.sh` instructed the operator to paste a service-role key into a shell file in the repo. Any environment where that script was ever executed should be rotated under the assumption the key is compromised — including shell history, swap files, terminal scrollback, and Time Machine / Volume Shadow Copy snapshots. See `docs/audits/phase0-baseline.md` §6.

---

## 1. Inventory before rotating

Before regenerating, list every place the current key lives so you can update them in one batch and minimize service downtime. As of PR-A landing:

| Place | Holds service-role today? | After rotation |
|---|---|---|
| `setup.sh` | Was a slot for it; **deleted in PR-A** | n/a |
| Frontend `.env*` files | No (`VITE_SUPABASE_ANON_KEY` only) | Stay no |
| `src/` source code | No | Stay no |
| `scripts/*.mjs` | No | Stay no |
| Supabase Edge Functions | None exist yet | When created, set via `supabase secrets set` — never bake into source |
| GitHub Actions CI | No CI exists yet (Phase 0 §5.2 #12) | When created, store as `SUPABASE_SERVICE_ROLE_KEY` repo secret |
| Your password manager | Yes (the source of truth) | Updated to new key in §3 |

Run a sanity grep before rotating:

```sh
# From repo root
grep -r -E "service_role|SUPABASE_SERVICE|sbp_|sb_secret" . \
  --exclude-dir=node_modules --exclude-dir=.git --exclude-dir=dist
```

Expect matches only in: `CLAUDE.md`, `docs/audits/phase0-baseline.md`, this file, `docs/runbooks/initial-setup.md`, and the buildout plan. If you see anything else, **stop and investigate** before regenerating — you may have a live consumer that will break the moment the key changes.

---

## 2. Regenerate in Supabase

For each affected project (today: just one; after Phase 0 §5.2 #11: three):

1. Open <https://supabase.com/dashboard/project/_/settings/api> for the project.
2. Scroll to **Project API keys** → **service_role** → **Reveal** → confirm it matches what's in your password manager (so you know the rotation is happening on the right project).
3. Click **Regenerate**. Confirm the warning. The old key stops working **immediately**.
4. Copy the new key into your password manager. **Do not** paste it anywhere else yet.

---

## 3. Update consumers

Today there are no live consumers (no Edge Functions, no CI). Skip to §4.

When consumers exist, update each in this order to minimize downtime:

1. **Edge Function secrets** —
   ```sh
   supabase secrets set SUPABASE_SERVICE_ROLE_KEY="<new key>" --project-ref <ref>
   ```
   Edge Functions pick up the new value on next invocation. No redeploy needed.
2. **GitHub Actions secret** — Settings → Secrets and variables → Actions → `SUPABASE_SERVICE_ROLE_KEY` → Update. Re-run any in-flight workflows that depend on it.
3. **Backup script secrets** (Phase 0 §5.2 #14, when it exists) — same channel as CI.
4. **Local engineer machines** — anyone with the old key in their personal `.env` or password manager updates from §2.

Do **not** add the key to any frontend env file. Vite bakes `VITE_*` into the browser bundle.

---

## 4. Verify

1. Hit a known service-role-protected endpoint with the new key:
   ```sh
   curl -s -H "Authorization: Bearer $NEW_KEY" -H "apikey: $NEW_KEY" \
     "https://<project-ref>.supabase.co/auth/v1/admin/users" | head -c 200
   ```
   Expect a JSON list of users (truncated). Anything else (401, html, error) means the new key didn't take or the URL is wrong.
2. Try the same call with the **old** key. Expect 401. If it succeeds, the regenerate didn't actually run — go back to §2 step 3.
3. Smoke-test any Edge Function that uses the key (none today).
4. Tail the Postgres logs for ~5 min for any new authentication failures coming from your own code. Real failures here mean a consumer you missed.

---

## 5. Document and move on

1. Note the rotation in the project's runbook history (one-line entry in `docs/runbooks/CHANGELOG.md` if it exists, or in your private ops journal).
2. If the rotation was triggered by a suspected exposure, file a brief incident note: what was exposed, what was rotated, when, what data (if any) the old key could have read. Audit-log review for the exposure window goes here too.
3. Schedule the next routine rotation (default 90 days out).

---

## Failure modes worth knowing

- **Regenerate clicked but consumers not updated → outage.** All Edge Functions / cron jobs / CI using the old key fail with 401 until updated. Mitigate by doing §3 in the same minute as §2.
- **New key pasted into a frontend `.env*` by mistake.** This is worse than the original problem — the next `npm run build` ships the key in the JS bundle. If this happens: regenerate immediately (start over at §2), strip the key from the env file, and check whether the bad bundle was deployed anywhere. If it was, treat the new key as compromised too.
- **Old key still active for a while because Supabase cached it.** Service-role rotation in Supabase is immediate; if the old key still works after regenerate, you're hitting a different project. Verify the project ref in the URL.

---

## Related

- `docs/runbooks/initial-setup.md` — the (no-credentials-in-files) replacement for the deleted `setup.sh`.
- `docs/audits/phase0-baseline.md` §6 — the audit finding that triggered this runbook.
- `CLAUDE.md` §2.8 + Hard Rule #1 — why service-role never lives in the frontend.

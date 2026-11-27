# Task #7033 — demo-build T10: Seed data and the nightly demo reset job with issue-on-failure

## Summary
The demo now has data and keeps it fresh. `supabase/seed.sql` loads the three sites, the three demo
staff profiles and 150 deterministic one-off units with about four months of back-dated history.
`scripts/reset-demo.mjs` creates the demo accounts through the Auth admin API (service-role key),
then in one transaction empties the stock and reloads the seed, so running it twice gives the same
state. `.github/workflows/reset-demo.yml` runs it nightly at 03:00 UTC and on dispatch, skips with a
notice when the owner's secrets are missing, and on failure opens (or comments on) the issue
"Nightly demo reset failed" with the run link.

## Files Changed
- `supabase/seed.sql`: one `do` block (atomic). Sites, profiles (joined to `auth.users` by email), 42 models x 4 finishes (150 used) with condition, whole-pound-ending-99p prices, cost 45-70% of price, final status mix, then move / reprice / reserve / release / sell / write-off as separate statements so the audit trigger records them, then events spread from creation to now and attributed to the demo staff. Refuses to load into non-empty stock.
- `scripts/reset-demo.mjs`: `resetDemo(client, {ensureUsers})` (exported for tests), `supabaseUrl(env)`, `authAdminUsers(url, key)`, CLI. Wipe disables the two `unit_events` guard triggers for the transaction, truncates `unit_events` and `units` with `restart identity`, restarts `unit_sku_seq`.
- `.github/workflows/reset-demo.yml`: schedule + dispatch, secret check step with `::notice`, `gh issue` create-or-comment on failure.
- `tests/db/reset-demo.test.ts`: contents, history shape, run-twice equality (and recovery after tampering), append-only still enforced after a reset, rollback on a failing seed, RLS view of the seed, URL derivation, CLI missing/bad secrets.
- `docs/demo.md` (new), `docs/hosting.md`, `AGENTS.md`, `docs/decisions/0002-append-only-audit.md`, `package.json` (`reset-demo` script).

## Migration Notes
None. No schema change.

## Rollout
- who: owner / where: GitHub, repository secrets / do: add `SUPABASE_DB_URL` and `SUPABASE_SERVICE_ROLE_KEY` (`docs/hosting.md` step 4) / check: Actions, Reset demo, Run workflow is green, then sign in as `demo_manager` with the password in `docs/demo.md`

## How to Access
`npm run reset-demo` with both secrets in the environment. Accounts, password and data: `docs/demo.md`.

## Acceptance Evidence
The task has no structured criteria; against its description:
- [x] Reset twice gives the same state: `tests/db/reset-demo.test.ts` "gives the same state when run twice" (PGlite, and the same file on a real Postgres 16).
- [x] About 150 plausible units, three sites, pence prices, a few months of events, no real names: seed tests.
- [x] Users with the documented password and profiles; wipe and reload; idempotent. The Auth admin call itself (`authAdminUsers`) is not exercised: it needs a live Supabase project. The test double replaces it.
- [x] Workflow nightly 03:00 UTC + dispatch; skips with a notice without secrets; issue on failure. Not run on GitHub (owner checks the first scheduled run).

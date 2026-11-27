# Task #7077 — Fix red main: Migrate failing

## Summary
The Migrate workflow failed on every push to `main` since it was added. The Actions log is not readable from the fleet (private repo, decision #3047), so the cause is inferred: the owner's `SUPABASE_DB_URL` secret (`docs/hosting.md`, step 4) is not set yet, and `scripts/migrate.mjs` exits "SUPABASE_DB_URL is not set". The workflow now checks the secret first and skips with a "Migrate skipped" notice when it is missing, so `main` stays green until the hosting steps are done. A secret that is set but wrong still fails loudly.

## Files Changed
- `.github/workflows/migrate.yml`: a `Check secret` step; checkout, setup-node, install and migrate run only when the secret exists.
- `docs/hosting.md`: missing secret skips, wrong secret fails.

## Migration Notes
None.

## Rollout
- who: owner | where: project:unit-stock | do: add the `SUPABASE_DB_URL` GitHub Actions secret (`docs/hosting.md` step 4) | check: Actions, Migrate, Run workflow is green and `migrations.schema_migrations` lists the migrations

## How to Access
Actions, Migrate.

## Acceptance Evidence
No criteria stated. Cause inferred, not observed: if the owner has already set the secret, the failure is something else (a bad connection string or a failing migration) and this change will not hide it; the run will still be red with the script's message.
- [x] Workflow YAML parses; the check step's shell branches simulated both ways locally.
- [x] `npm ci`, typecheck, lint, test, build run locally (below).

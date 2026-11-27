# Task #7028 — demo-build T5: Migrate on merge and the hosting handoff (Supabase + Vercel owner steps)

## Summary
Migrations now apply themselves. `scripts/migrate.mjs` applies `supabase/migrations/*.sql` in
filename order to `SUPABASE_DB_URL`, records each file (name and SHA-256) in
`migrations.schema_migrations`, and runs each file in its own transaction with its record. A second
run applies nothing, a failing file rolls back whole and stops the run, and an applied file that was
edited fails the run. `.github/workflows/migrate.yml` runs it on every push to `main`.
`docs/hosting.md` lists the owner's one-off Supabase, Vercel, GitHub-secret and DNS steps and what
each variable is for. The owner steps are tracked by a decision request, not by this task.

## Files Changed
- `scripts/migrate.mjs`: the migrator (`applyMigrations(client, options)` is exported for tests; the CLI reads `SUPABASE_DB_URL`, never prints it, advisory lock for one run at a time).
- `.github/workflows/migrate.yml`: push to `main` and manual dispatch; `concurrency` group `migrate` without cancel; `npm ci`, then the script. A non-zero exit fails the run.
- `.github/workflows/ci.yml`: `db` job gets a step that runs the script twice against the Postgres 17 service (second run must say "Up to date").
- `tests/db/migrate.test.ts`: order, idempotence, rollback of a failing file, edited-file refusal, missing and unreachable `SUPABASE_DB_URL` (no secret in output).
- `docs/hosting.md`: owner steps 1-5 (Supabase London, Auth, Vercel lhr1, GitHub secrets, `unit.tinkerage.dev` with Cloudflare grey-cloud CNAME), variable table, how migrate-on-merge behaves.
- `package.json`: `migrate` script. `AGENTS.md`: command and the migrate workflow.

## Migration Notes
None. The tracking table is created by the script, in schema `migrations` (not exposed by the Supabase API), not by a migration file.

## Rollout
- who: owner / where: Supabase, Vercel, GitHub, Cloudflare / do: the five steps in `docs/hosting.md` / check: Actions, Migrate, Run workflow is green and `migrations.schema_migrations` lists the migrations.

## How to Access
`SUPABASE_DB_URL=postgresql://... npm run migrate` applies pending migrations. Owner steps: `docs/hosting.md`.

## Acceptance Evidence
The task has no structured criteria; against its description:
- [x] Applies in order, tracks applied files, one transaction each, idempotent: `tests/db/migrate.test.ts` (PGlite) and a manual run twice on a real Postgres 16 (second run "Up to date").
- [x] Workflow on push to `main` with the `SUPABASE_DB_URL` secret, fails loudly: `.github/workflows/migrate.yml`, missing-secret test. Not run on GitHub (needs the owner's secret; Actions unreadable from the fleet, decision #3047).
- [x] `docs/hosting.md` with the exact owner steps and variables, including the custom domain.
- [ ] One owner decision request listing the steps: filed separately (see the task comments).

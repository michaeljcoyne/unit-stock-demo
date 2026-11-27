# Task #7026 — demo-build T3: RLS policies, stock functions and the RLS test suite

## Summary
Makes Postgres the authorisation layer. RLS policies scope rows per role (sales: own site; manager
and warehouse: all sites), column privileges hide `units.cost_pence` from every API role, and two
owner-rights views give cost (`unit_costs`) and redacted history (`unit_history`) back to whoever
may see them. Seven `security invoker` stock functions take the actions, and a `before insert or
update` trigger on `units` runs the same per-action rulebook on every row change, so a raw
`update` cannot sidestep the functions. Errors carry stable SQLSTATEs `US001`-`US005`. The DB test
harness gains a real-Postgres backend (`TEST_DATABASE_URL`), and CI gets a `db` job on Postgres 17.

## Files Changed
- `supabase/migrations/20261127000003_rls_policies.sql`: `private` schema with `staff_role()` and `sales_site()`; revokes of the Supabase default grants; column grants on `units`; policies on `sites`, `staff_profiles`, `units`; views `unit_costs` and `unit_history`.
- `supabase/migrations/20261127000004_stock_functions.sql`: `private.check_unit_action` (roles and statuses per action), the `units_guard_change` trigger, `private.lock_unit`/`set_unit_status`, and `receive_unit`, `move_unit`, `reprice_unit`, `reserve_unit`, `release_unit`, `sell_unit`, `write_off_unit`.
- `tests/db/harness.ts`: backend-neutral `Db`/`Tx` types; with `TEST_DATABASE_URL` each test file gets its own scratch database (created, migrated under an advisory lock, dropped on close).
- `tests/db/fixtures.ts`: sites, one user per role plus a user with no profile, unit helpers, `outcome()`.
- `tests/db/rls.test.ts`: role × action × own/other site matrix (56 cases), raw-write refusals, read visibility, cost hiding, direct writes to events/views/sites/profiles, anon.
- `tests/db/functions.test.ts`: every action from every status, a full unit lifecycle, owner-level state machine, input validation, unknown units.
- `tests/db/schema.test.ts`: the table list now ignores views.
- `.github/workflows/ci.yml`: `db` job (Postgres 17 service, plain `psql` apply, then `npm run test:db`).
- `package.json`, `package-lock.json`: `pg` 8.23.1 and `@types/pg` 8.23.1 (dev).
- `docs/decisions/0003-rls-is-the-authorisation-layer.md`, `AGENTS.md` (working rule and commands).

## Migration Notes
Two new migrations, applied after T2's. Not yet applied anywhere (no Supabase project until T5).
They create schema `private`; on Supabase it is not in the API's exposed schemas, which is the
point. The stock functions' `site_id` parameters are `integer` (the column is `smallint`) so callers
need no cast.

## Rollout
None needed. Migrations apply on merge once T5 adds the migrate-on-merge workflow.

## How to Access
- `npm run test:db` runs the DB tests on PGlite; `TEST_DATABASE_URL=postgresql://postgres@host:port/postgres npm run test:db` runs them on a real Postgres (a superuser connection; each file creates and drops its own database).
- From the app (T7-T9): read units by naming columns (never `select *`), join `unit_costs` for cost, read `unit_history` for the timeline, and call `supabase.rpc('sell_unit', { unit_id })` etc. Map `error.code` (`US001` not found, `US002` wrong status, `US003` role not allowed, `US004` no staff profile, `US005` bad input with the field in `error.details`).

## Acceptance Evidence
- [x] RLS on every table, policies per role as the spec's Roles section (`rls.test.ts` role matrix and reading tests).
- [x] Sales cannot read cost: not from `units`, not from `unit_costs`, not from history (`reading units` tests).
- [x] Nobody can write `unit_events` directly (`nobody writes the audit trail ...` tests, every role and anon).
- [x] Stock functions are `security invoker` and enforce the state machine with stable codes (`functions.test.ts`).
- [x] CI `db` job on `postgres:17` applies shim + migrations and runs the DB tests (replayed locally on Postgres 16; Actions not readable from the fleet, per the owner's ruling for demo-build).
- [x] Decision record 0003.

## Notes for later tasks
- T6's demo usernames `demo-manager` etc. do not match `staff_profiles_username_format` (`^[a-z0-9_]{3,32}$`, no hyphens): use `demo_manager` or widen the check in a new migration.
- T10's reset can run as `service_role` or the table owner: role checks are skipped there, but the state machine still applies to updates, so seeded history must follow legal transitions (a sold unit cannot go back to stock). Inserts are not transition-checked.

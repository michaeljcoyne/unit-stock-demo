# Task #7025 — demo-build T2: Core schema and audit trail migrations, with a DB test harness

## Summary
Adds the first two SQL migrations and an in-process database test harness. The core schema has
`sites`, `staff_profiles` and `units` (SKU `MB-000001` onwards from a sequence, integer pence with
`>= 0` checks, text status/condition/kind/role columns with named check constraints), with RLS on
for every table and no policies yet (T3). The audit migration adds `unit_events`: one event per
inserted or changed unit row, written by a `security definer` trigger, with insert/update/delete/
truncate revoked from the API roles and a trigger that raises on update, delete and truncate for
everyone else. A PGlite spike showed roles, `set role`, privileges and RLS policies work in-process,
so `npm test` runs the schema tests with no database server.

## Files Changed
- `supabase/migrations/20261127000001_core_schema.sql`: sites, staff profiles, units, SKU sequence and `next_unit_sku()`, `updated_at` trigger, RLS on.
- `supabase/migrations/20261127000002_audit_trail.sql`: `unit_events`, the event trigger, the append-only guards and revokes.
- `tests/db/auth-shim.sql`: test-only `auth` schema, `auth.users`, `auth.uid()`, roles `anon`/`authenticated`/`service_role`, and Supabase's default grants of all privileges on new `public` tables, sequences and functions to those roles (so a forgotten revoke fails the tests).
- `tests/db/harness.ts`: `createTestDb()` (fresh PGlite, shim + migrations in filename order) and `asUser(userId, fn)`.
- `tests/db/schema.test.ts`: 31 tests for constraints, SKU, staff profiles, events and append-only rules.
- `package.json`, `package-lock.json`: `@electric-sql/pglite` 0.6.0 (dev), `test:db` script.
- `docs/decisions/0001-money-in-pence.md`, `docs/decisions/0002-append-only-audit.md`.

## Migration Notes
Two new migrations, not yet applied anywhere (no Supabase project until T5). They rely on
Supabase's `auth.users`, `auth.uid()` and the `anon`/`authenticated`/`service_role` roles.

## Rollout
None needed. Migrations apply on merge once T5 adds the migrate-on-merge workflow.

## How to Access
`npm test` (all tests) or `npm run test:db` (schema tests only). In a test file:
`const t = await createTestDb()` in `beforeAll`, `t.db` as the superuser, `t.asUser(id, tx => ...)`
as a signed-in user, `t.close()` in `afterAll`.

## Acceptance Evidence
- [x] Constraints reject negative pence and bad statuses (`units constraints` tests).
- [x] SKU is generated from the sequence, in order, unique, widening past six digits (`SKU` tests).
- [x] Every unit change writes exactly one event: one per insert, per changed row, per multi-row update row; none for a no-op or rolled-back update (`unit events` tests).
- [x] Events cannot be updated, deleted or truncated, by the owner (trigger) or the API roles (privileges) (`unit events are append-only` tests). Mutation check: deleting the `revoke` on `unit_events` fails 4 tests (the three grants tests and the signed-in write test).
- [x] Clean `npm ci && npm run typecheck && npm run lint && npm test && npm run build` passes locally.

## Notes for later tasks
- The PGlite session user is the superuser `postgres`: it bypasses RLS, so RLS tests (T3) must use `asUser`.
- As on Supabase, the shim grants the API roles everything on new `public` objects: a T3 table or function that a role must not use needs an explicit revoke, and a test that the revoke holds.
- T3's CI job against a real Postgres remains the authoritative gate for RLS behaviour.
- Status transitions are not checked here; T3's stock functions own the state machine.

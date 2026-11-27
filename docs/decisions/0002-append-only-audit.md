# 0002: Append-only audit trail for units

**Status:** accepted

## Context
Every change to a unit must be recorded (who, when, what changed), and history must never be
rewritten. Relying on app code to write history misses changes made any other way.

## Decision
- `unit_events` is written only by an `after insert or update` trigger on `units`
  (`security definer`), one row per changed unit row: `received` on insert, then `reserved`,
  `released`, `sold`, `written_off` for status changes, `moved` for a site change, `repriced` for
  a price change, else `edited`. `from_state`/`to_state` hold only the changed columns, and the
  actor is `auth.uid()`. An update that changes nothing writes nothing.
- `insert`, `update`, `delete` and `truncate` on `unit_events` are revoked from `anon`,
  `authenticated` and `service_role`, and a trigger raises on update, delete and truncate for
  anyone else, including the table owner. A unit with history cannot be deleted (foreign key).
- Schema tests run in-process on PGlite (`tests/db/harness.ts`): a spike showed it supports
  `create role`, `set role`, privileges and RLS policies, so no database server is needed. A real
  Postgres job in CI is the authoritative check for the RLS suite.

## Consequences
- History is complete whichever path changed a unit, and cannot be edited through the API.
- A superuser can still disable the triggers; that is outside what the app can do.
- The nightly demo reset does exactly that: `scripts/reset-demo.mjs` disables the two guard triggers
  inside one transaction, with the table owner's rights, to empty and reload invented demo data
  (`docs/demo.md`). Real stock is never wiped this way.
- One event per statement row means a combined change is labelled by its most significant part.

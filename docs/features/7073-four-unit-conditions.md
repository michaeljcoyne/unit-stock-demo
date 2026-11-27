# Task #7073 — demo-build T14: Four unit conditions (new, ex_display, graded_b, graded_c)

## Summary

The owner approved four unit conditions (decision #3059). The core schema allowed `new`,
`ex_display` and a single `graded`; the new migration splits `graded` into `graded_b` and
`graded_c`. Existing `graded` rows become `graded_b`, and the audit trigger records each converted
row as an `edited` event, so history shows the change. `receive_unit` needed no change: it takes
the condition as text and the constraint guards it (new tests confirm all four values are accepted
and `graded` is refused with `invalid_input` naming `units_condition_valid`).

Display labels belong to the UI tasks. `docs/design/README.md` does not exist yet (T4 has not
merged), so the value-to-label mapping is recorded here:

| Stored value | Label |
|---|---|
| `new` | New (boxed) |
| `ex_display` | Ex-display |
| `graded_b` | Graded B |
| `graded_c` | Graded C |

## Files Changed

- `supabase/migrations/20261127000005_unit_conditions.sql` — drop the old constraint, convert `graded` to `graded_b`, add the four-value constraint.
- `tests/db/schema.test.ts` — each of the four values accepted; `graded`, `Graded B`, `graded_a` and blank rejected; the migration converts an existing `graded` unit (run inside a rolled-back transaction).
- `tests/db/functions.test.ts` — `receive_unit` stores each of the four conditions; refuses `graded`; the walk-through test uses `graded_b`.
- `tests/db/rls.test.ts` — the receive case uses `graded_c`.

## Migration Notes

`20261127000005_unit_conditions.sql` replaces the `units_condition_valid` check. The earlier
migration is untouched. The data update runs between the drop and the add, because the old
constraint would reject `graded_b`.

## Rollout

None needed. `.github/workflows/migrate.yml` applies the migration on merge to `main`.

## How to Access

Database only; no screen shows conditions yet. Run `npm run test:db`.

## Acceptance Evidence

- [x] DB tests pass locally, including the new constraint tests: `npm test` gives 5 files, 202 tests passing; typecheck and lint clean.

# Task #9707 — Stop a visitor changing a shared demo account's password

## Summary
Any visitor signed in to a shared demo account could change its password or email through Supabase
Auth and lock everyone else out of that role until the nightly reset. A trigger on `auth.users` now
refuses both for the three demo accounts. Why it checks the new hash:
[decision 0006](../decisions/0006-demo-accounts-are-locked-by-a-trigger.md).

## Files Changed
- `supabase/migrations/20261227000001_lock_demo_accounts.sql`: the trigger and its function
- `tests/db/demo-accounts.test.ts`: what is refused and what still works
- `tests/db/reset-demo.test.ts`: the stand-in for the Auth admin API now writes password hashes
- `tests/db/auth-shim.sql`, `tests/db/harness.ts`, `tests/db/migrate.test.ts`: the extra
  `auth.users` columns, and pgcrypto
- `docs/decisions/0006-demo-accounts-are-locked-by-a-trigger.md`, `docs/demo.md`

## Migration Notes
`20261227000001_lock_demo_accounts.sql` adds a trigger to `auth.users`. It changes no rows. To undo it,
add a migration with `drop trigger guard_demo_account on auth.users;`.

## Rollout
- who: fleet
  where: GitHub Actions
  do: nothing to start; the Migrate workflow applies the migration on the push to `main`
  check: the Migrate run for the merge commit is green, and the next Reset demo run is green

## How to Access
Nothing to see in the app: the "Try the demo" buttons keep working.

## Acceptance Evidence
- [x] Password and email changes are refused on each demo account; the tests fail without the migration
- [x] A sign-in style update, another account and the reset still work
- [x] The same on a local Supabase Auth v2.200.0 server with Postgres 17, through the real reset script
- [ ] The hosted project: not tried before the merge

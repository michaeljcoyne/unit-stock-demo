# 0006: A trigger keeps the shared demo accounts' password and email

**Status:** accepted

## Context
The three demo accounts are shared and their password is public (`docs/demo.md`). Supabase Auth lets
any signed-in user change their own password and email, so one visitor could lock everyone else out
of a role until the nightly reset. Row-level security does not cover this: Auth writes `auth.users`
itself. It uses the same statement and the same database role for a user's own change and for the
admin API call the reset makes, so the database cannot tell the two apart by who is asking.

## Decision
A `before update` trigger on `auth.users`, for the three demo emails only, looks at the result. A
new password hash is accepted only if it is a hash of the documented password; a new or requested
email is refused. The trigger's condition skips it for every write that touches neither, so sign-ins
and other staff accounts never run it.

## Consequences
- The nightly reset still works, because it writes a fresh hash of the same password.
- The documented password is now in three places: `lib/auth.ts`, `scripts/reset-demo.mjs` and the
  trigger function. Changing it needs a new migration that replaces `private.guard_demo_account()`.
  If that is forgotten, `tests/db/reset-demo.test.ts` fails.
- Auth answers a refused change with a generic 500, not a clear message. The app has no such screen.
- Nobody can change these two fields on a demo account, the project owner's dashboard included.
  Deleting an account and running the reset still recreates it.

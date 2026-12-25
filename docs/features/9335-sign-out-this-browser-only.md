# Task #9335 — Sign out only this browser, not every visitor sharing a demo account

## Summary
The demo accounts are public, so many visitors are signed in as the same user. Sign out used the
Supabase default, `scope: "global"`, which ends every session that user has, so one visitor signing
out also signed out everyone else on that role. It now passes `scope: "local"`, which ends only the
session in the browser that pressed the button.

## Files Changed
- `app/login/actions.ts`: `signOut` passes `{ scope: "local" }`
- `test/login-actions.test.ts`: asserts the scope

## Migration Notes
None.

## Rollout
None needed.

## How to Access
Sign in as the same demo role in two browsers, sign out of one and reload the other: it stays
signed in.

## Acceptance Evidence
- [x] The sign-out action asks for `scope: "local"` (`test/login-actions.test.ts`)
- [x] CI commands pass locally (typecheck, lint, test, build)
- [ ] Two browsers against a deployment: not run, previews are behind Vercel sign-in
- [ ] Merged: happens at review

# Task #7179 — [Audit] Add security headers: block framing, nosniff, referrer policy

## Summary
Every response now carries `X-Frame-Options: DENY`, `Content-Security-Policy: frame-ancestors 'none'`,
`X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin` and
`Permissions-Policy: camera=(), microphone=(), geolocation=()`. Other sites can no longer frame the
signed-in app. There is no `script-src`; the reasoning is in `docs/decisions/0005-security-response-headers.md`.

## Files Changed
- `lib/security-headers.ts`: the exported header list.
- `next.config.ts`: `headers()` applies the list to `/:path*`.
- `test/security-headers.test.ts`: pins the list and the config wiring.
- `docs/decisions/0005-security-response-headers.md` and its README row.

## Migration Notes
None.

## Rollout
None needed.

## How to Access
`curl -I <deployment>/login` (and `/stock`, which redirects signed-out visitors but still carries the headers).

## Acceptance Evidence
- [x] Unit test on the exported headers list: `test/security-headers.test.ts`.
- [x] `curl -I` on a local production build shows all five headers on `/login` and on `/stock` (307 to login). Preview check is left to the reviewer, as the preview is not reachable from the fleet.
- [x] `npm run typecheck`, `lint`, `test` (442 passed) and `build` pass locally.

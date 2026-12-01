# 0005. Security response headers, frame-ancestors only CSP

Status: accepted

## Context

The app sent no security response headers, so any site could frame the signed-in app and trick
staff into clicking the sell, reserve or write-off buttons (clickjacking). Browsers also had no
instruction against MIME sniffing, no referrer policy and no limit on camera, microphone or
location. A dependency audit, the RLS migrations, the service-role-key rule and the login `next`
redirect check were reviewed and are sound; this was the one gap.

## Decision

`next.config.ts` sends these on every path, from the list in `lib/security-headers.ts`:

- `X-Frame-Options: DENY` and `Content-Security-Policy: frame-ancestors 'none'`
- `X-Content-Type-Options: nosniff`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy: camera=(), microphone=(), geolocation=()`

The CSP has **no `script-src`**. A script policy needs per-request nonces, which make every page
dynamic and fight `cacheComponents`, and the Vercel preview injects its own scripts. Framing was
the real risk, and `frame-ancestors` covers it alone.

## Consequences

- The app cannot be embedded in a frame or iframe anywhere, including by the owner's own pages.
- A future `script-src` is a new record that replaces this one.
- `test/security-headers.test.ts` pins the list and that `next.config.ts` applies it to `/:path*`.

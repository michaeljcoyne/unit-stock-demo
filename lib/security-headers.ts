/**
 * Response headers sent on every route (wired up in `next.config.ts`).
 *
 * The CSP is `frame-ancestors` only: it stops other sites framing the signed-in app
 * (clickjacking on the sell, reserve and write-off buttons). It has no `script-src`, because a
 * nonce-based one does not fit `cacheComponents` and the Vercel preview scripts. `X-Frame-Options`
 * is the same rule for older browsers. See `docs/decisions/0005-security-response-headers.md`.
 */
export const securityHeaders: ReadonlyArray<{ key: string; value: string }> = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

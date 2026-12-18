# Task #8119 — Add error boundaries so a failed data load shows a recovery screen

## Summary
A failed data load (Supabase slow or unreachable) used to show Next.js's generic error page. It now
shows a recovery screen in the design tokens: "Something went wrong", one plain sentence, **Try again**
(calls `retry()`) and **Go to stock**. The error's own text is never shown.

Why `retry` and not `reset`: the stock list throws in a Server Component. In Next 16.4 `reset` only clears
the boundary's state and re-renders the same failed payload; `retry` also calls `router.refresh()`, so
the data is fetched again (`node_modules/next/dist/docs/.../error.md`). The task text said `reset()`; that is older Next.

`app/global-error.tsx` replaces the root layout, so it applies the `next/font` variables itself; both
fonts now live in `lib/fonts.ts`, shared with `app/layout.tsx`.

## Screenshots
None captured: the fleet cannot reach a live deployment (see Acceptance Evidence).

## Files Changed
- `components/recovery-screen.tsx`: the shared screen.
- `app/(app)/error.tsx`: boundary under the signed-in layout (header stays).
- `lib/fonts.ts`: the two `next/font` definitions, moved out of `app/layout.tsx`.
- `app/global-error.tsx`: boundary for root-layout failures; brings its own `<html>`/`<body>` and theme script.
- `test/error-boundaries.test.tsx`: renders both, checks no error text and that Try again calls `retry`.
- `docs/design/README.md`: one line under "Decisions made while building".

## Migration Notes
None.

## Rollout
None needed.

## How to Access
Make a stock page throw (e.g. point `NEXT_PUBLIC_SUPABASE_URL` at an unreachable host locally) and open `/stock`.

## Acceptance Evidence
- [x] Boundary markup uses only token classes (`bg-surface`, `text-ink2`, `border-line2`, `bg-accent`), so light and dark follow the theme; not viewed in a browser.
- [x] Try again calls `retry` (unit test). `npm run typecheck`, `lint`, `test` (446 passed) and `build` pass.

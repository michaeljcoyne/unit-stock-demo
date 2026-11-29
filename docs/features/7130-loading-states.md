# Task #7130 — Loading states: skeleton placeholders, filter pending feedback and a short page fade

## Summary
Every page waits on Supabase in London, and the wait used to show almost nothing. Now:

- **Skeletons** in the shape of the real content: the stock list (heading row, the filter toolbar,
  eight table rows, or cards below 720px), a unit's page (SKU and title, photo, facts, price box,
  actions, history) and the header (nav, theme button, name and avatar). They copy the real markup
  class for class, and each bar is sample text in the real type drawn in `--line`, so every line
  keeps its height. The sample text is CSS-generated (`content: attr(data-bone)`), so neither a
  screen reader nor a test's `getByText` finds it. Skeletons are `aria-hidden`; the region around
  them is `aria-busy` with one "Loading stock…" line. They pulse only under `motion-safe`.
- **Role-shaped skeletons:** a manager's list has cost and margin, and a sales user has no Receive
  button or nav item. The header stores the signed-in role in `localStorage`. A head script, next
  to the theme one, puts it on `<html data-role>` before first paint, and the skeletons read it
  through two Tailwind variants (`as-manager:`, `as-sales:`). The hint grants nothing; RLS still
  decides what a role sees.
- **Filter and search pending state:** the URL update runs in a transition shared, through context,
  by the filters and the results under them. While it is pending the current rows stay up at 60%
  opacity, `aria-busy`, with a 3px indeterminate accent bar above them. No skeleton, so no flash.
- **Page fade:** each page is wrapped in React's `<ViewTransition>` with a 150ms opacity-only
  cross-fade. The browser's own root fade is off, so the header does not fade. Next 16.3 removed
  `experimental.viewTransition`: view transitions work on 16.4 with no config, including for routes
  that `cacheComponents` brings back from the hidden cache. Reduced motion turns off every
  view-transition animation, the pulse, the bar's slide and the opacity transition.

The action buttons (`unit-actions.tsx`, `receive-form.tsx`) are unchanged, as the task asked.

## Screenshots
Attached to the task. `e2e/loading.spec.ts` captured them on the branch preview, holding back the
page's data request with a Playwright `route` delay, in light and dark at 1280 and 375:
`skeleton-stock-*`, `skeleton-unit-*` (MB-000001) and `filter-pending-*`. The header placeholder
only shows on a full page load (the layout persists across client navigations), so its crops come
from a local page that renders it.

## Files Changed
- `components/skeletons.tsx`: `StockListSkeleton`, `UnitDetailSkeleton`, `HeaderSessionSkeleton`.
- `components/stock-pending.tsx`: `StockPending` (shared transition), `StockResults` (dim, bar,
  `aria-busy`), `useStockPending`.
- `components/stock-filters.tsx`: `router.replace` runs in the shared transition.
- `components/page-fade.tsx`: the `<ViewTransition>` wrapper for each page.
- `components/role-hint.tsx`, `lib/role-hint.ts`: the role hint and its head script.
- `app/(app)/stock/page.tsx`, `app/(app)/stock/[sku]/page.tsx`, `app/(app)/stock/receive/page.tsx`,
  `app/(app)/layout.tsx`, `app/layout.tsx`: the fallbacks, the fade and the hint wired in.
- `app/globals.css`: the `as-manager`/`as-sales` variants, the bar's keyframes and the view
  transition rules, each with its reduced-motion override.
- `e2e/loading.spec.ts`: the filter pending state appears and clears. At 1280 and 375, the
  skeletons are measured against the content that replaces them, and the screenshots are taken.
  With reduced motion, no animation runs.
- `test/loading-states.test.tsx`: skeleton markup (busy region, no readable text, role classes,
  pulse only under `motion-safe`), the idle results, the role-hint script.
- `docs/design/README.md`: four new "Decisions made while building" lines, and the header line
  updated.

## Migration Notes
None.

## Rollout
None needed.

## How to Access
Sign in as any demo role. Open `/stock`, change a filter, then open a unit. On a fast connection the
skeletons may only flash; Chrome DevTools "Slow 4G" makes them easy to see.

## Acceptance Evidence
- [x] Screenshots of the /stock and /stock/MB-000001 skeletons and the mid-filter state, light and
      dark, desktop and phone: taken by the E2E run on the branch preview (attached).
- [x] No layout shift when content replaces the skeleton. The spec measures each anchor in the
      skeleton and again in the content, and fails on more than 1px. On the preview, as a manager,
      at 1280 and 375, everything matched to the pixel: the list's heading, filters, results top and
      first row or card (147px on a phone), and the unit page's title (two lines on a phone), photo
      and price box (170px, with the cost block). What sits under the actions can still move: the
      number of buttons and history entries depends on the unit.
- [x] Reduced motion: no pulse and no fade. The spec records every animation with a duration
      through a skeleton load and a filter change, and finds none.
- [x] An e2e spec covers the filter pending state appearing and clearing.
- [x] Lint, typecheck, build and the e2e suite pass (CI and the preview E2E run). `npm test` passes
      apart from `test/select-style.test.ts`, which fails on `main` itself since `dcb6f6f` moved the
      select chevron to `--ink3` (fix: task #7134); this branch does not touch selects.

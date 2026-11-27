# Task #7030 — demo-build T7: Stock list screen and money formatting

## Summary
`/stock` is now the stock list from `docs/design/`: heading with a count line, a search box and four
filters (site, status, category, condition) kept in the URL, a table from 720px up and one card per
unit below, status pills, an empty state, and a Receive stock button for manager and warehouse.
Cost and margin appear for managers only. `lib/money.ts` holds the pence helpers the later screens
reuse.

## Screenshots
Attached to the task: manager and sales at 1280 and 375 in light and dark, warehouse at 1280, and
the empty state. They were taken against a local Supabase stand-in (`next start` plus a scratch
server that answers the auth and PostgREST calls); the real RLS is covered by `tests/db`.

## Files Changed
- `lib/money.ts`, `lib/money.test.ts`: `formatPence` (`£1,234.50`), `formatPenceShort` (drops `.00`,
  the screens' style), `parsePounds` (`"1,234.50"` → 123450; rejects negatives, a third decimal,
  junk and anything over the database `integer` limit), `marginPence`, `marginPercent`.
- `lib/queries/units.ts`: URL params → filters, the PostgREST search filter, `listUnits` (filters,
  25 per page, newest first), `listSites`, `countVisibleUnits`. No role checks: RLS decides which
  rows come back. `cost_pence` is never selected from `units`; with `withCost` it is read from the
  `unit_costs` view for the page's unit ids.
- `app/(app)/stock/page.tsx`: the server component; asks for cost only for managers.
- `components/stock-table.tsx`, `components/stock-filters.tsx`, `components/status-pill.tsx`.
- `test/units-query.test.ts`, `test/stock-list.test.tsx`: param parsing, search injection, that
  sales never touches cost, and that the markup has no cost or margin without it.
- `docs/design/README.md`: decisions made while building.

## Migration Notes
None.

## Rollout
None needed.

## How to Access
Sign in (any demo role) and open `/stock`. Filters: `/stock?q=oak&status=in_stock&site=2`.

## Acceptance Evidence
- [x] As sales, cost is not in the HTML or the RSC payload (fetched `/stock` both ways: no `cost`
      text, no `cost_pence`; the stand-in's log shows no `unit_costs` request for sales).
- [x] Screenshots per role at 1280 and 375.
- [x] Money helpers have unit tests for rounding, negatives, large values.

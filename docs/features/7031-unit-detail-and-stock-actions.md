# Task #7031 — demo-build T8: Unit detail page, history timeline and stock action server actions

## Summary
`/stock/<SKU>` is the unit detail screen from `docs/design/`: SKU and status, the title, the photo
placeholder and facts (category, condition, site, received), the price card (cost and margin for
managers only), the actions card and the history timeline. The six stock actions (reserve, release,
sell, move, reprice, write off) are server actions that validate the form with zod and call the
matching SQL function. They do not check the role themselves: the database decides, so a form
posted by hand meets the same rules as a button, and a refusal comes back as one clear sentence.

## Screenshots
Attached to the task: manager at 1280 (light) and 375/390 (dark), sales at 1280 (dark), warehouse
at 375 (light), each action panel, a sale refused because the unit had just been sold, and the
wrapped button row at 420. They were taken against a local stand-in for Supabase (`next start`
plus a scratch server answering the Auth and PostgREST calls from PGlite with the real migrations
and `supabase/seed.sql`), so RLS and the stock functions in the shots are the real ones.

## Files Changed
- `app/(app)/stock/[sku]/page.tsx`: the server component. Reads the unit, its cost (managers only)
  and its history; works out which buttons to draw. A malformed or unknown SKU is a 404.
- `app/(app)/stock/[sku]/not-found.tsx`: "Unit not found", also what sales see for another site's unit.
- `app/(app)/stock/[sku]/actions.ts`: `reserveUnit`, `releaseUnit`, `sellUnit`, `moveUnit`,
  `repriceUnit`, `writeOffUnit`. Each: `requireStaff()`, zod-validate, `supabase.rpc(<function>)`,
  map the error code, `revalidatePath` the unit and the list.
- `lib/validation/unit.ts`, `lib/validation/unit.test.ts`: the form schemas (unit id, SKU, target
  site, price typed in pounds and parsed to pence with `parsePounds`) and `parseForm`.
- `lib/unit-actions.ts`: which buttons a role sees for a status (mirrors `private.check_unit_action`),
  the role notes, and `stockErrorMessage`, keyed on SQLSTATE `US001`-`US005` and `42501`.
- `lib/queries/unit-detail.ts`: `getUnitBySku` (cost from `unit_costs`) and `listUnitHistory`
  (from `unit_history`, names from `staff_profiles`).
- `lib/unit-history.ts`: turns events into timeline entries (follows the price so a sale reads
  "Sold for £649"; cost only for managers) and formats UK times.
- `components/unit-actions.tsx` (client), `components/unit-history.tsx`, `components/back-to-stock.tsx`.
- `lib/queries/units.ts`, `components/stock-table.tsx`: `conditionLabel` moved to the query module
  so the list and the detail page share it.
- `test/unit-actions.test.ts`, `test/unit-history.test.tsx`: the button rules, the error messages,
  each action's RPC call and refresh, a hand-posted refusal, and the timeline.
- `test/unit-actions-form.test.tsx` (jsdom): a refused Move keeps the chosen site, and a panel
  closes once the refreshed unit no longer offers its action.
- `tests/db/unit-actions.test.ts`: for every role, status and action, the button is drawn exactly
  when the SQL function, run as that user, succeeds.
- `docs/design/README.md`: decisions made while building.

## Migration Notes
None.

## Rollout
None needed.

## How to Access
Sign in (any demo role), open `/stock` and choose a unit, or go straight to `/stock/MB-000012`.
Managers see every action a unit's status allows; sales see reserve, release and sell at their own
site; warehouse see move.

## Acceptance Evidence
- [x] Each action works for the allowed role: in the browser, manager repriced, moved, reserved,
      sold and wrote off; sales released a reservation; warehouse moved a unit. Each time the panel
      closed and the status, price card and history updated.
- [x] Each action is refused with a clear message for other roles, even when posted by hand: as
      sales, POSTing the reprice, write-off and move server actions directly (`Next-Action`
      header, real session) returned "Sales staff can't reprice units." / "... write off units." /
      "... move units."; as warehouse, sell, release and reprice returned "Warehouse staff can't
      sell units." and so on. The stand-in's log shows each reached the SQL function, and the units
      were unchanged. A sale of another site's unit returned "This unit was not found, or it is
      not at your site."
- [x] Screenshots attached.

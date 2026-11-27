# Task #7032 — demo-build T9: Receive stock screen

## Summary
`/stock/receive` books in one unit: title, category, condition, cost, price and site, with a live
margin readout beside the form. Money is typed in pounds and sent to `receive_unit` as pence. On
success it opens the new unit at `/stock/<SKU>`. Manager and warehouse use the form; sales (no nav
item) see "Sales can't book in stock. Ask a manager or the warehouse team." instead.

## Screenshots
Attached to the task: 1280 light filled, 1280 dark with price below cost, 375 dark empty. They show
the form component on a scratch page, because there is no Supabase on the fleet host to sign in to;
the sign-in redirect, role check and database call are covered by tests.
Rework: `receive-error-keeps-values-1280.png` and `-375.png` show a refused submit (cost only) with title,
category, condition, site and cost kept and the red line shown; the 375 one also shows the stacked fields.

## Files Changed
- `lib/validation/receive.ts`, `lib/validation/receive.test.ts`: zod schema over the form's text
  fields; `parseReceiveForm` returns pence and the one error to show (first wrong field in form order).
- `app/(app)/stock/receive/actions.ts`: server action calling `receive_unit` through the user's
  session; maps `US003` (not permitted) and `US005` (bad input) to sentences, redirects on success.
- `app/(app)/stock/receive/page.tsx`, `components/receive-form.tsx`: the screen, the controlled
  money inputs and the margin readout.
- `lib/money.ts`, `lib/money.test.ts`: `marginSummary` (amount, percent of price, multiple of cost).
- `test/receive-action.test.ts`: the action with a mocked Supabase client.
- `docs/design/README.md`: decisions made while building.

## Migration Notes
None.

## Rollout
None needed.

## How to Access
Sign in as the warehouse or manager demo user and open Receive in the nav, or `/stock/receive`.

## Acceptance Evidence
- [x] Warehouse can receive and the history gets a `received` event: `tests/db/functions.test.ts`
      ("books a unit in stock ... records who received it") runs `receive_unit` as the warehouse user.
- [x] Sales is refused: no nav item, the page shows the refusal with no form, the action returns it
      without a database call, and `US003` from the database shows the same sentence.
- [ ] Not run end to end in a browser against a real database (no Supabase on the host). The redirect
      target `/stock/<SKU>` is a not-found page until the unit detail task lands.

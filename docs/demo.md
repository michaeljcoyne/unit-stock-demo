# Demo accounts and data

The hosted demo at https://unit.tinkerage.dev runs on invented data for the fictional **Millbrook
Furniture Outlet**. Nothing here is real: every name, product and email is made up.

## Accounts

| Username | Name | Role | Scope | What it shows |
|---|---|---|---|---|
| `demo_manager` | Dana Okafor | manager | all sites | everything, with cost and margin |
| `demo_sales` | Tom Reid | sales | Millbrook | one site, no cost; reserve, release, sell |
| `demo_warehouse` | Sam Patel | warehouse | all sites; based at Riverside Warehouse, which the header shows | receive and move |

All three share the password `millbrook-demo-2026`. It is public on purpose: the sign-in screen's
"Try the demo as ..." buttons use these accounts. Each account's sign-in email is
`<username>@staff.millbrook.invalid` (`.invalid` is reserved: no inbox can exist); the app maps a
username to it, for these accounts and for any other staff account.
Sign-up is off, so these are the only accounts.

A visitor cannot change the password or email of these accounts: a trigger on `auth.users` refuses
it ([0006](decisions/0006-demo-accounts-are-locked-by-a-trigger.md)). To change the documented
password, add a migration that replaces the trigger's function, in the same change as `lib/auth.ts`
and `scripts/reset-demo.mjs`.

## Data

`supabase/seed.sql` loads:

- three sites: **Millbrook** and **Eastgate** (stores) and **Riverside Warehouse**;
- 150 one-off units across Sofas, Chairs, Tables, Dining, Storage, Beds and Outdoor, in all four
  conditions (new, ex-display, graded B, graded C), priced in whole pounds ending 99p and costed
  at 45 to 70 percent of price (all stored as integer pence);
- about four months of history: received (many at the warehouse, then moved to a store), marked
  down, reserved, released, sold and written off, each by one of the demo accounts.

The data is deterministic (no `random()`): unit 1 is always the same unit, with SKU `MB-000001`.
Only the timestamps move, because they count back from the moment of loading.

## Resetting

`.github/workflows/reset-demo.yml` runs `scripts/reset-demo.mjs` every night at 03:00 UTC (and on
demand). It makes sure the three accounts exist with the password above, empties the stock and its
history, and reloads the seed, all in one transaction, so anything visitors did is gone by morning.
Running it twice gives the same state (`tests/db/reset-demo.test.ts`). Setup and the two secrets it
needs: [hosting.md](hosting.md).

The reset is the one place that empties `unit_events`, which is append-only for everyone else
([0002](decisions/0002-append-only-audit.md)). It does so with the database owner's rights, inside
that one transaction, by switching the two guard triggers off and back on. It is for this invented
data only.

`supabase/seed.sql` refuses to load into stock that already has units. To load the seed by hand
into an empty database, run it with `psql -f supabase/seed.sql`; to reset a populated one, use
`npm run reset-demo`.

## End-to-end specs

`e2e/` holds Playwright specs that sign in as each demo account (`e2e/roles.spec.ts`: sales sees no
cost and has no reprice, warehouse can receive and move but not sell, manager sees cost) and change
stock (`e2e/stock.spec.ts`: warehouse receives and moves a unit, manager reprices one and reads the
event in its history). The specs that change data are tagged `@writes`; each books in its own unit
(title starting "E2E") and touches only that, and the nightly reset removes it.

`.github/workflows/e2e.yml` runs them on a Vercel preview when Vercel reports the deployment
succeeded, with the preview URL as `BASE_URL`, and uploads the report as an artifact. A preview
behind Deployment Protection needs the optional repository secret
`VERCEL_AUTOMATION_BYPASS_SECRET` (the project's "Protection Bypass for Automation" value).

By hand: `npx playwright install chromium`, then `BASE_URL=https://unit.tinkerage.dev npm run e2e`
(add `-- --grep-invert @writes` to leave out the data-changing specs). Without `BASE_URL` they run
against `http://localhost:3000`.

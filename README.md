# Unit Stock

A small stock system for **Millbrook Furniture Outlet**, a fictional furniture clearance retailer
where every item is a one-off unit: its own SKU, condition, cost, price, site and history. Three
staff roles see and do different things, and **Postgres row-level security** enforces that, not the
UI. Built with Next.js 16, TypeScript, Supabase and Vercel as a portfolio piece; the company, staff
and data are all invented.

**Live demo: <https://unit.tinkerage.dev>**. Sign in with one click on the "Try the demo as ..." buttons,
or by hand:

| Username | Password | Role |
|---|---|---|
| `demo_manager` | `millbrook-demo-2026` | manager: everything, at all sites, with cost and margin |
| `demo_sales` | `millbrook-demo-2026` | sales: Millbrook only, no cost |
| `demo_warehouse` | `millbrook-demo-2026` | warehouse: all sites, receives and moves stock |

The password is public on purpose and the data resets every night ([docs/demo.md](docs/demo.md)).

## Screenshots

Taken from the live demo. Light and dark, desktop (1280px) and phone (375px), one per screen; all 18
are in [docs/screenshots/](docs/screenshots/README.md). The owner-approved designs they follow are in
[docs/design/](docs/design/README.md).

The manager's stock list, light, and a unit's detail and history, dark:

<img src="docs/screenshots/list-light-desktop.png" alt="Stock list as the manager, light theme, desktop" width="100%">

<img src="docs/screenshots/detail-dark-desktop.png" alt="Unit detail with its history, dark theme, desktop" width="100%">

The same list as `demo_sales` sees it (no cost column), and the phone layout of the detail screen:

<img src="docs/screenshots/list-sales-light-desktop.png" alt="Stock list as sales, light theme, desktop, no cost column" width="100%">

<img src="docs/screenshots/detail-light-phone.png" alt="Unit detail, light theme, phone" width="320">

## Architecture

```
Browser ──► Vercel (Next.js 16, App Router)
              server components read, server actions write
              │   anon key + the signed-in user's session only
              ▼
            Supabase
              Auth (usernames mapped to <username>@staff.millbrook.invalid)
              Postgres: RLS policies, column privileges, stock functions, append-only history
```

- **No separate API server.** Screens are server components; writes are server actions that call
  Postgres functions (`receive_unit`, `move_unit`, `reprice_unit`, `reserve_unit`, `release_unit`,
  `sell_unit`, `write_off_unit`).
- **The database is the rulebook.** One function, `private.check_unit_action`, says which role may take
  each action from which status, and a trigger on `units` applies it to every raw update too.
- **Every change is recorded** in an append-only `unit_events` table, written by a trigger, so history
  is complete whichever path changed a unit.
- **Money is integer pence** from the database to the browser; pounds appear only when displayed.
- **The app never holds the service-role key.** It runs with the anon key and the user's session.
- **Schema changes are SQL migrations** in `supabase/migrations/`, applied on merge to `main`.

The reasoning behind each choice is in the [decision records](docs/decisions/README.md).

## Roles

| | manager | sales | warehouse |
|---|---|---|---|
| Sees units at | all sites | own site only | all sites |
| Sees cost and margin on screen | yes | no | no |
| Receive a unit | yes | no | yes |
| Move between sites | yes | no | yes |
| Reprice (in stock) | yes | no | no |
| Reserve, release | yes | yes | no |
| Sell | yes | yes | no |
| Write off (in stock) | yes | no | no |

A unit is `in_stock`, `reserved`, `sold` or `written_off`. In stock can be reserved, sold or written
off; reserved can be released or sold; sold and written off are final. The rules live in
`private.check_unit_action` ([supabase/migrations/20261127000004_stock_functions.sql](supabase/migrations/20261127000004_stock_functions.sql)).
The database lets warehouse read cost (they book units in at cost), but no screen shows it to them.

## How RLS is tested

The database tests in `tests/db/` run the real migrations and act as each role, with `set role` and the
claims Supabase puts in a session, then check what that role can read, write and call.

- **In-process by default.** `npm run test:db` (and `npm test`) runs them on PGlite, Postgres compiled
  to WebAssembly, so no database server or docker is needed.
- **On a real Postgres.** Set `TEST_DATABASE_URL` and the same suite runs there. CI's `db` job does
  this on a Postgres 17 service, and it is the authoritative run.
- **What they cover.** Which rows each role sees, that `cost_pence` is not readable from `units`,
  every action's allowed roles and statuses, the stable error codes `US001` to `US005`, history that
  cannot be changed or deleted, the migration runner, and the nightly reset.

On top of those, Playwright specs in `e2e/` sign in as each demo account on a deployment and check the
same boundaries through the UI (sales sees no cost and has no reprice; warehouse cannot sell).

## Run it locally

You need Node.js 22 and a Supabase project (the free tier is enough; there is no local database setup).

```bash
npm ci
cp .env.example .env.local   # fill in NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY
npm run dev                  # http://localhost:3000
```

Load the schema and demo data into that project with `SUPABASE_DB_URL=... npm run migrate`, then
`npm run reset-demo` (needs the service-role key too). Hosting setup, with what each variable is for,
is in [docs/hosting.md](docs/hosting.md).

```bash
npm run typecheck   # types
npm run lint        # ESLint
npm test            # unit and database tests (no setup needed)
npm run e2e         # Playwright, against BASE_URL (default http://localhost:3000)
npm run build       # production build
```

## CI and deploy

- **Every push** to `main` or a `dev/**` branch runs `.github/workflows/ci.yml`: install, typecheck,
  lint, test and build, plus the database tests on Postgres 17.
- **Vercel** builds a preview for every branch push. When it succeeds, `.github/workflows/e2e.yml` runs
  the Playwright specs against that preview.
- **Merging to `main`** deploys production on Vercel, and `.github/workflows/migrate.yml` applies new
  migrations to the hosted database. Applied migrations are checksummed: editing one fails the run.
- **Nightly**, `.github/workflows/reset-demo.yml` puts the demo accounts and seed data back.

## How this was built

Most of this repository was written by AI agents working through a task queue, one small branch
at a time, each reviewed before it merged to `main`. [AGENTS.md](AGENTS.md) holds the rules they
worked under.

Built overnight in 7 h 47 m (26 Nov 2026, 20:23 to 27 Nov, 04:10 UK time): 15 tasks, 426 automated
tests, each change checked by a separate AI reviewer before it merged.

## More

- [AGENTS.md](AGENTS.md): business rules, stack and working rules for anyone changing the code.
- [docs/decisions/](docs/decisions/README.md): decision records.
- [docs/demo.md](docs/demo.md): demo accounts, data and the nightly reset.
- [docs/hosting.md](docs/hosting.md): Supabase, Vercel and the GitHub secrets.
- [docs/features/](docs/features/): a note per piece of work, with what changed and how it was checked.

## License

MIT: see [LICENSE](LICENSE).

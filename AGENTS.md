# AGENTS.md

Instructions for anyone, human or AI agent, changing this repository. Keep this file true: if you
change a rule below, change it here in the same change.

## What this is

A stock system for **Millbrook Furniture Outlet**, a fictional furniture clearance retailer with two
stores (Millbrook, Eastgate) and one warehouse (Riverside Warehouse). It is a public portfolio
piece: every company, person and email in code, data, commits and docs is invented. Never add a
real one.

## Business rules

- **Every item is a one-off unit.** There are no quantities: each unit has its own SKU, title,
  category, condition, cost, price, site, status and history. Receiving three identical chairs
  means three units.
- **Unit status** is one of `in_stock`, `reserved`, `sold`, `written_off`, and only moves through
  the stock actions (receive, move, reprice, reserve, release, sell, write off). Each action checks
  the current status first.
- **Every change is recorded** in an append-only history (who, when, what changed). History rows
  are never updated or deleted.
- **Money is integer pence everywhere**: `integer`/`bigint` in Postgres, a `number` of pence in
  TypeScript. Never floats, never pounds in the database. Format to pounds only at display time.
- **Staff roles:**
  - **manager**: everything at all sites; sees cost and margin; can reprice and write off.
  - **sales**: units at their own site only; cannot see cost; can reserve, release and sell.
  - **warehouse**: all sites; can receive and move units; cannot sell or reprice.

## Stack

- **Next.js 16** App Router, **React 19**, **TypeScript** (strict). Screens are server components;
  writes are server actions. There is no separate API server.
- **Supabase**: Postgres and Auth. Clients come from `@supabase/ssr`:
  `lib/supabase/server.ts` for server components and actions (per request, cookie session) and
  `lib/supabase/client.ts` for client components. Public settings are validated by `lib/env.ts`.
- **Sign-in** is Supabase Auth with usernames: `lib/auth.ts` maps a username to
  `<username>@staff.millbrook.invalid`, holds the public demo accounts (one per role) and
  `requireStaff()`, which server components and actions call for the signed-in profile.
  `proxy.ts` refreshes the session on every request and sends signed-out visitors to `/login`.
- **Zod** for validating input at the edges (forms, env).
- **Tailwind CSS v4** for styling. The design tokens from `docs/design/tokens.md` live in
  `app/globals.css` (light, dark, and Tailwind `@theme` names such as `bg-surface`, `text-ink2`,
  `wide:`); components use those, never a literal colour.
- **Vitest** for unit tests, **Playwright** (`e2e/`) for end-to-end specs against a deployment, **ESLint** (flat config, `eslint-config-next`) for linting.
- **Playwright trap:** `cacheComponents` keeps the previous route mounted but hidden after a client navigation, so
  a page-wide `getByText`/`getByLabel` can match twice and strict mode fails. Scope page-content locators
  with `view(page)` from `e2e/sign-in.ts` (the visible `main`); never switch `cacheComponents` off to pass.
  A Suspense fallback that duplicates a form (`/login`) is visible until the streamed copy replaces it, so a
  fill-then-submit can lose its input: sign in with `signInWithPassword` from the same file, which retries.
- **Vercel** for hosting and per-branch preview deploys; **GitHub Actions** for CI.

## Working rules

- **Schema changes only through migrations.** Add a new SQL file in `supabase/migrations/`; never
  edit an applied one and never change the database by hand.
- **Row-level security is the authorisation.** Every table has RLS on, and what a role may see or do
  is decided by Postgres policies and privileges, not by hiding buttons. App code uses the anon key
  and the signed-in user's session only; the service-role key is never used at request time and is
  never in the app's environment. Units change only through the stock functions (`receive_unit`,
  `move_unit`, ...), whose errors carry stable codes `US001`-`US005`; `cost_pence` is not readable
  from `units` (read `unit_costs`), and history is read from `unit_history`
  (`docs/decisions/0003-rls-is-the-authorisation-layer.md`).
- **No docker on the fleet.** Never run `supabase start`. Database tests run in-process or against
  the Postgres service in GitHub Actions.
- **Small branches**, one concern each, reviewed before they merge to `main`, with clear commit messages. CI must be green.
- **Test on the preview.** Check a change on its Vercel preview deploy before asking for review.
- **No design invention.** UI follows the owner-approved design in `docs/design/`. Where it is silent, decide in
  its spirit (same tokens, spacing and type, one accent) and add one line to "Decisions made while building"
  in `docs/design/README.md`.
- **Record lasting choices** as a numbered file in `docs/decisions/` and add it to that folder's README.

## Where things are

- `app/`, `components/`, `lib/`: the Next.js app (`app/login`, `app/(app)/stock` for the list, unit detail
  and receive screens).
- `supabase/migrations/`, `supabase/seed.sql`: the schema, policies, stock functions and demo data.
- `test/`: unit and component tests. `tests/db/`: database tests (RLS, functions, migrations, reset).
  `e2e/`: Playwright specs per demo role.
- `docs/`: `decisions/` (why), `design/` (the approved screens and tokens), `demo.md`, `hosting.md`,
  `features/` (a note per task), `screenshots/`.

## Commands

```bash
npm ci              # install exactly what package-lock.json pins
npm run dev         # local dev server
npm run typecheck   # generate route types, then tsc --noEmit
npm run lint        # ESLint
npm test            # Vitest, once (database tests run in-process on PGlite)
npm run test:db     # database tests only; set TEST_DATABASE_URL to run them on a real Postgres
npm run migrate     # apply supabase/migrations to SUPABASE_DB_URL (CI does this on merge to main)
npm run reset-demo  # empty the stock and reload supabase/seed.sql on the hosted demo (CI does this nightly)
npm run e2e         # Playwright specs in e2e/ against BASE_URL (default http://localhost:3000); --grep-invert @writes skips the data-changing ones
npm run build       # production build
```

CI (`.github/workflows/ci.yml`) runs install, typecheck, lint, test and build on every pull request
and on pushes to `main` and `dev/**`, and a `db` job that applies the migrations to a Postgres 17
service and runs the database tests against it.

`.github/workflows/migrate.yml` applies the migrations to the hosted Supabase database on every
push to `main`, with `scripts/migrate.mjs` and the `SUPABASE_DB_URL` secret. Applied migration
files are checksummed: editing one makes that run fail. Hosting setup and what each variable is
for are in `docs/hosting.md`.

`.github/workflows/reset-demo.yml` resets the demo every night: `scripts/reset-demo.mjs` ensures the three
demo accounts and reloads `supabase/seed.sql` (`docs/demo.md`). It skips with a notice when the secrets
are not set, and opens an issue when it fails.

## Environment

Copy `.env.example` to `.env.local` and fill in `NEXT_PUBLIC_SUPABASE_URL` and
`NEXT_PUBLIC_SUPABASE_ANON_KEY`. Both are public by design. Never commit `.env*` files other than
`.env.example`.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

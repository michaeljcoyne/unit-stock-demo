# Hosting

The demo runs on the owner's own **Supabase** (Postgres and Auth) and **Vercel** (the Next.js app)
accounts, at **https://unit.tinkerage.dev**. Neither can be created by the build fleet, so the
steps below are done once by the owner. Everything else is already in the repository: the
migrations apply themselves on every merge to `main` (`.github/workflows/migrate.yml`).

Never paste a key, password or connection string into an issue, a pull request, a commit or a
chat. They go only into the two places named below.

## Owner steps

Do them in this order; step 5 needs the Vercel project from step 3.

1. **Create the Supabase project.** Free tier, region **London (eu-west-2)**. Keep the database
   password in a password manager: it is needed for step 4.
2. **Configure Auth** (Authentication in the Supabase dashboard).
   - Providers: **Email** on.
   - **Confirm email: off** (the demo's users are made up and have no inbox).
   - **Allow new users to sign up: off.** The demo accounts are created by the seed task, not by
     visitors.
3. **Create the Vercel project** from the GitHub repository `michaeljcoyne/unit-stock`.
   - Framework: Next.js (detected). Function region: **London (`lhr1`)**.
   - Environment variables, for **Production and Preview**:
     `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` (Supabase: Project Settings,
     API). Both are public by design; row-level security protects the data.
   - Add no other variable. In particular the database URL and the service-role key never go to
     Vercel: the app runs with the anon key and the signed-in user's session only.
4. **Add the GitHub repository secrets** (repository Settings, Secrets and variables, Actions).
   - `SUPABASE_DB_URL`: the Postgres connection string, with the password filled in. Use the
     **Session pooler** string (Supabase: Connect, then Session pooler, port 5432). GitHub's
     runners only have IPv4, and the direct connection host is IPv6-only on the free tier. Do not
     use the Transaction pooler (port 6543): the migration script holds a session-level lock.
   - `SUPABASE_SERVICE_ROLE_KEY`: Project Settings, API. Used only by the nightly reset job
     (`.github/workflows/reset-demo.yml`), to create the demo accounts. Nothing else reads it.
     Until both secrets exist the reset job skips with a notice and stays green.
5. **Custom domain `unit.tinkerage.dev`.**
   1. Vercel project, Settings, Domains: add `unit.tinkerage.dev` for **Production**. Vercel shows
      the CNAME target to use.
   2. Cloudflare, zone `tinkerage.dev`, DNS: add a record of type **CNAME**, name `unit`, target
      the value Vercel showed, proxy status **DNS only (grey cloud)**. Vercel has to answer the
      certificate challenge itself; an orange-cloud proxy blocks it.
   3. Supabase, Authentication, URL Configuration: set **Site URL** to
      `https://unit.tinkerage.dev` and add `https://unit.tinkerage.dev/**` to the redirect URLs.
      Add the Vercel preview pattern too if previews need to sign in.

After step 4, the first push to `main` (or Actions, Migrate, Run workflow) applies all migrations
to the new database. Check the run is green.

## What each variable is for

| Name | Where it lives | Used by | Secret? |
|---|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Vercel (Production, Preview), `.env.local` | The app, browser and server | No |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Vercel (Production, Preview), `.env.local` | The app, browser and server | No (public by design) |
| `SUPABASE_DB_URL` | GitHub Actions secret only | `scripts/migrate.mjs` in the Migrate workflow | **Yes** |
| `SUPABASE_SERVICE_ROLE_KEY` | GitHub Actions secret only | The nightly reset job (`scripts/reset-demo.mjs`) | **Yes** |
| `SUPABASE_URL` | GitHub Actions variable (optional) | The reset job; only if the project URL cannot be read from the two secrets | No |

## Migrations on merge

`scripts/migrate.mjs` applies `supabase/migrations/*.sql` in filename order to `SUPABASE_DB_URL`.
Run it by hand with `SUPABASE_DB_URL=... npm run migrate`.

- **Tracking.** Applied files are recorded in `migrations.schema_migrations` (name, SHA-256 of the
  file, time). That schema is not exposed by the Supabase API. A run applies only unrecorded
  files, so running it twice is safe.
- **One transaction per file**, together with its record. A file that fails rolls back whole,
  nothing later runs, and the Migrate workflow fails. Fix forward with a new file.
- **Applied files are frozen.** If a recorded file's contents change, the run fails rather than
  skip it or run it again. This is `AGENTS.md`'s rule (never edit an applied migration) enforced.
- **One run at a time.** A database advisory lock and the workflow's `concurrency` group stop two
  pushes from migrating at once.
- **Order of events on a merge.** CI and Migrate start together on the push to `main`. CI's `db`
  job has already run the same migrations on a Postgres 17 service for the pull request, so a
  migration that reaches `main` has been applied to a real Postgres before.
- **Missing secret.** Before step 4 the workflow skips with a "Migrate skipped" notice and stays green;
  it applies everything on the first push or manual run after the secret exists.
- **Wrong secret.** The script fails with "Could not connect" and never prints the connection string.
  (Run by hand without the variable it says "SUPABASE_DB_URL is not set".)

## Nightly demo reset

`.github/workflows/reset-demo.yml` runs at 03:00 UTC and on manual dispatch (Actions, Reset demo,
Run workflow). It runs `scripts/reset-demo.mjs`, which creates the three demo accounts if they are
missing (and resets their password if it drifted), then empties the stock and reloads
`supabase/seed.sql`. Accounts and data: [demo.md](demo.md).

- **Needs** `SUPABASE_DB_URL` and `SUPABASE_SERVICE_ROLE_KEY`. If either is missing the run ends
  green with a "Demo reset skipped" notice. The project URL for the Auth admin API is read from the
  service-role key's project reference, or from the database URL; if neither works (a key that is
  not a JWT and a database URL that is not Supabase's), set a repository **variable** `SUPABASE_URL`
  to `https://<project-ref>.supabase.co`.
- **One transaction.** A failed reset rolls back to the previous data. A failed run opens one issue
  titled "Nightly demo reset failed" with the run link, or comments on it if it is already open.
  Close the issue once a run is green.
- **Owner check.** After step 4, run it once by hand and sign in as a demo user.

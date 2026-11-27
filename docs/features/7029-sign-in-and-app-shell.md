# Task #7029 — demo-build T6: Username sign-in, demo role buttons and the app shell with design tokens

## Summary
Staff sign in with a username and password, or with one click as the public demo manager, sales or
warehouse user. Signed-out visitors are sent to `/login` (and back to where they were going after
signing in). Signed-in pages share an app shell: brand, nav (Stock, plus Receive for manager and
warehouse), Light/Dark theme button, and the user's name, role and scope with an initials avatar
that signs out. The approved design tokens (light and dark) are in `app/globals.css`, with the
export's fonts. `/` goes to `/stock`, which is a placeholder until the stock list screen lands.

## Screenshots
Attached to the task: sign in at 1280 and 375 in light and dark, the wrong-password state, and the
shell for each demo role at 1280 and 375 in light and dark.

## Files Changed
- `app/globals.css`: design tokens (light, dark under `[data-theme="dark"]` and the system
  preference), Tailwind `@theme` names, type scale, radii, the 720px `wide:` breakpoint.
- `app/layout.tsx`: Hanken Grotesk and JetBrains Mono via `next/font`, the pre-paint theme script.
- `app/page.tsx`: redirects to `/stock`.
- `app/login/page.tsx`, `components/login-form.tsx`, `app/login/actions.ts`: the sign-in screen,
  `signIn` (username or demo role) and `signOut` server actions.
- `proxy.ts`: refreshes the Supabase session on every request; redirects signed-out visitors to
  `/login?next=…`.
- `lib/auth.ts`: username → `<username>@staff.millbrook.invalid`, the demo accounts and password,
  `safeNextPath`, header labels, and `requireStaff()` (per-request cached profile lookup).
- `lib/theme.ts`, `components/theme-toggle.tsx`: theme storage key, pre-paint script, the toggle.
- `app/(app)/layout.tsx`, `components/nav.tsx`: the app shell.
- `app/(app)/stock/page.tsx`: placeholder stock page (replaced by the stock list screen).
- `test/auth.test.ts`, `test/login-actions.test.ts`: username mapping, demo usernames against the
  schema's check constraint, `safeNextPath`, header labels, and the sign-in/sign-out actions.
- `test/demo-accounts.test.ts`: the demo usernames, password and emails in `lib/auth.ts` match the
  ones `scripts/reset-demo.mjs` creates.
- `scripts/reset-demo.mjs`, `supabase/seed.sql`, `docs/demo.md`: the demo accounts' emails move to
  `<username>@staff.millbrook.invalid`, the same mapping the sign-in page uses.
- `lib/supabase/server.ts`, `test/supabase-server.test.ts`: reads cookies before the Supabase
  settings, so `npm run build` works without a `.env` (as in CI).
- `vitest.config.ts`: resolves `server-only` to its no-op build so server modules can be unit-tested.
- `docs/design/README.md`: decisions made while building. `AGENTS.md`: sign-in and token notes.

## Migration Notes
None.

## Rollout
- who: owner
  where: project:unit-stock
  do: only if a demo reset ran before this merge (it would have created `demo_*@example.com` users): in Supabase, Authentication → Users, delete those three users, which also removes their staff profiles, then run the reset (`reset-demo.yml` or `npm run reset-demo`). Otherwise the reset fails on the unique `staff_profiles.username` and rolls back. Nothing else is new beyond `docs/hosting.md` steps 1-2 and 5.3 (email provider on, sign-ups off, site URL). The reset creates `demo_manager`, `demo_sales`, `demo_warehouse` as `<username>@staff.millbrook.invalid` with the password in `lib/auth.ts` and `scripts/reset-demo.mjs`. To confirm: each "Try the demo as …" button on `/login` opens `/stock` with that role in the header. No typed check fits (the result is a signed-in page, and the site has no public URL yet), so the owner ticks this step.

## How to Access
Open `/login` (any page redirects there when signed out). Press "Try the demo as Manager" (or Sales,
Warehouse), or sign in with a staff username and password. Press the initials avatar to sign out.

## Acceptance Evidence
- [x] Signing in as each demo user shows their role in the shell (browser run against a local
      Supabase stand-in: Manager · All sites, Sales · Millbrook, Warehouse · Riverside Warehouse).
- [x] Signed-out access redirects to `/login` (`/stock` → `/login?next=%2Fstock`; `/` → `/login`).
- [x] Screenshots at 1280px and 375px attached, light and dark.

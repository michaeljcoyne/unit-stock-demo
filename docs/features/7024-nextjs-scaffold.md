# Task #7024 — demo-build T1: Next.js 16 scaffold, tooling, CI and AGENTS.md

## Summary
Replaces the plain Node template with a Next.js 16 App Router app (TypeScript strict, React 19,
Tailwind CSS v4) and the tooling every later task builds on: ESLint flat config, Vitest, the
`typecheck`/`lint`/`test`/`build` scripts and a GitHub Actions workflow that runs them. Adds the
Supabase clients (`@supabase/ssr`) for server and browser, with the public settings validated by
zod, and a first `AGENTS.md` with the business, stack and working rules. The home page is a neutral
placeholder; no design yet (T4 gates UI).

## Files Changed
- `package.json`, `package-lock.json`: Next 16.4.6, React 19.3.1, `@supabase/ssr`, `@supabase/supabase-js`, `zod`, `server-only`; dev tooling pinned to exact versions.
- `tsconfig.json`, `next.config.ts`, `eslint.config.mjs`, `vitest.config.ts`: config, based on `create-next-app@16.4.6` defaults (`cacheComponents` and `partialPrefetching` on, Tailwind through `@tailwindcss/turbopack`). `.claude/` is excluded from lint and typecheck.
- `app/layout.tsx`, `app/page.tsx`, `app/globals.css`, `app/favicon.ico`: placeholder shell and page.
- `lib/env.ts`: validates `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
- `lib/supabase/server.ts`, `lib/supabase/client.ts`: per-request cookie client for server code; browser client for client components. Anon key only.
- `test/env.test.ts`: Vitest tests for the env validation.
- `.env.example`, `.gitignore`: the two public settings; `.env*` ignored except the example.
- `.github/workflows/ci.yml`: install, typecheck, lint, test, build on pull requests and pushes to `main` and `dev/**`.
- `AGENTS.md`, `CLAUDE.md`, `README.md`: rules and commands. `CLAUDE.md` points to `AGENTS.md` and keeps the fleet sections.
- Removed `src/index.js`, `test/index.test.js` (the template).

## Migration Notes
None.

## Rollout
None needed.

## How to Access
`npm ci && npm run dev`, then open http://localhost:3000: a placeholder page reading
"Millbrook Furniture Outlet". No Supabase settings are needed until sign-in lands.

## Acceptance Evidence
- [x] `npm ci && npm run typecheck && npm run lint && npm test && npm run build` pass locally (clean `node_modules`, Node 22.23).
- [ ] The same pass in GitHub Actions on the branch: workflow pushed, result not readable from the worker host (private repo, no GitHub token).

## Notes for later tasks
- `typecheck` runs `next typegen` first so the global `LayoutProps`/`PageProps` route types exist for `tsc`.
- TypeScript is pinned to 6.0.x: `typescript-eslint` (via `eslint-config-next`) supports `<6.1`. ESLint stays on 9 because `eslint-plugin-react` does not support 10 yet; npm prints a deprecation warning for ESLint 9.
- `cacheComponents` is on (the Next 16.4 default): reading cookies in a server component needs a `<Suspense>` boundary above it.

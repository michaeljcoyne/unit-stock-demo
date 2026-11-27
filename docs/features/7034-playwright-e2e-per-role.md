# Task #7034 — demo-build T11: Playwright e2e per role, run on the Vercel preview

## Summary
Playwright specs for the three demo roles, a config that takes the site from `BASE_URL`, and a
workflow that runs them against a Vercel preview when its deployment succeeds. Only the
signed-out spec could be run here: the hosted demo is not reachable from the fleet host and there is
no database to sign in against, so the signed-in specs are written against the pages' markup and
unrun (see Acceptance Evidence).

## Files Changed
- `playwright.config.ts`: `BASE_URL` (default `http://localhost:3000`), desktop Chrome, HTML report in CI, optional `x-vercel-protection-bypass` header from `VERCEL_AUTOMATION_BYPASS_SECRET`.
- `e2e/sign-in.ts`: demo sign-in helper, a unique-title helper, "open the first unit with status X".
- `e2e/roles.spec.ts`: signed-out redirect, wrong password, username and password, sign out; manager sees cost and margin and has reprice and write off; sales sees no cost, has no reprice or write off, is locked to one site and cannot receive; warehouse can receive and move but not sell or reprice.
- `e2e/stock.spec.ts` (`@writes`): warehouse receives a unit and moves it; manager reprices a unit and reads "Repriced" in its history; a refused price keeps the panel open.
- `.github/workflows/e2e.yml`: `deployment_status` success on a non-production deployment, checks out the deployed sha, installs Chromium, runs `npm run e2e`, uploads `playwright-report/` and `test-results/`.
- `package.json`, `package-lock.json`: `@playwright/test` 1.65.1 (exact), `e2e` script. `.gitignore`: report folders. `AGENTS.md`, `docs/demo.md`: the stack line, the command, how the specs run.

## Migration Notes
None.

## Rollout
- who: owner / where: Vercel project settings and GitHub, repository secrets / do: only if previews sit behind Deployment Protection, add the project's "Protection Bypass for Automation" value as `VERCEL_AUTOMATION_BYPASS_SECRET` / check: the E2E workflow's run on a pull request's preview is green

## How to Access
`BASE_URL=https://unit.tinkerage.dev npm run e2e` after `npx playwright install chromium`.

## Acceptance Evidence
- [x] Specs for each role, data-writing ones tagged `@writes`: `e2e/roles.spec.ts`, `e2e/stock.spec.ts`.
- [x] `.github/workflows/e2e.yml` runs on Vercel's `deployment_status` success against the preview URL and uploads the report.
- [x] Data-writing specs work on units they book in themselves; the nightly reset restores the rest.
- [ ] Local run against the hosted demo: not possible from the fleet host (no route to `unit.tinkerage.dev`). Ran against `next start` instead: the signed-out spec passes; the ten signed-in specs need a Supabase project and were not run.

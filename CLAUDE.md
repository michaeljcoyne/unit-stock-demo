# unit-stock

## Overview
Public portfolio demo: a small stock system for a made-up furniture clearance outlet where every item is a one-off unit. Next.js 16 App Router + TypeScript, Supabase Postgres with row-level security per staff role, SQL migrations tested in GitHub Actions, Vercel preview deploys, AGENTS.md.

## Stack: Node.js
- Node.js 22, ES modules (`"type": "module"`), no TypeScript build unless a task adds one.
- Tests use the built-in runner (`node --test`), in `test/*.test.js`.
- Pin new dependencies in package.json and commit package-lock.json.

## Commands
```bash
# Smoke test (run after claiming a task, before starting)
npm test

# Tests
npm test
```

## Worker host toolchain
DevFleet checks these on every worker host when the project is created; a missing one is an owner action on /rollout, not a failed spawn.
- Node.js 22 and npm

## Important Rules
- Workers use the `worker_branch` strategy: work on `dev/<task>-<slug>`, never push to the deploy branch.
- Run the smoke test before starting and the tests before submitting for review.
- The shared worker skills in `.claude/skills/` are installed by DevFleet. Do not edit them here: changes are made in task-manager and synced.

# Task #7127 — Finish the public README: live screenshots, build stats, no pull-request claims

## Summary
The README's front page now shows real screenshots from the live demo, the build numbers from the
task log, and wording that matches how the code was built (branches reviewed before they merged to
`main`; this repository has no pull requests). The 18 owner-supplied PNGs are committed unchanged in
`docs/screenshots/`.

## Screenshots
Inline in the README: manager list (light, desktop), unit detail (dark, desktop), sales list (light,
desktop, no cost column) and unit detail (light, phone). The rest are linked via `docs/screenshots/`.

## Files Changed
- `docs/screenshots/*.png`: the 18 attached screenshots, unchanged.
- `docs/screenshots/README.md`: status says they were taken from the live demo on 2026-11-29 after a reset.
- `README.md`: Screenshots section, build stats, "How this was built" and "CI and deploy" wording.
- `AGENTS.md`, `docs/hosting.md`, `docs/features/7034-playwright-e2e-per-role.md`: pull-request wording.
- `docs/hosting.md`: repository name is `michaeljcoyne/unit-stock-demo`.

## Migration Notes
None.

## Rollout
None needed.

## How to Access
Open the repository front page, or `README.md` in a markdown preview.

## Acceptance Evidence
- [x] 18 PNGs committed unchanged; README references use relative paths.
- [x] No "pull request" claim about this repository's own process remains; CI's `on:` lists
  `pull_request` and pushes to `main` and `dev/**`, so the README says "every push to `main` or a `dev/**` branch".
- [x] No `michaeljcoyne/unit-stock` name without `-demo` remains.
- [x] typecheck, lint, 426 tests and build pass.

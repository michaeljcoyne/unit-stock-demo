# Task #7129 — Dropdown arrows sit too close to the right edge (Firefox)

## Summary
Every `<select>` now draws its own chevron, so the arrow has the same clear space from the border in
every browser. One `select` rule in `app/globals.css`; no component changed.

## Files Changed
- `app/globals.css`: `appearance: none`, `padding-right: 2.5rem`, and a chevron built from two gradient
  strokes 1rem from the right edge in `--ink2` (45% of it when `:disabled`). The rule is unlayered, so it
  wins over the `px-*` utilities on the controls; background colour, focus ring and disabled styles are untouched.
- `test/select-style.test.ts`: pins the rule.
- `docs/design/README.md`: one line under "Decisions made while building".

## Migration Notes
None.

## Rollout
None needed.

## How to Access
/stock filters, /stock/receive, and the Move panel on a unit's detail page.

## Acceptance Evidence
- [x] Chevron 1rem from the edge, light and dark, disabled dimmed (Chromium screenshots attached).
- [ ] Firefox screenshots: no Firefox on the worker host (see the submit comment).
- [x] typecheck, lint, tests and build pass.

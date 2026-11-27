# Task #7027 — demo-build T4: Import the owner's Claude Design export and get it approved (blocks all UI)

## Summary
Imports the owner's Claude Design export as the build reference for every UI task: 24 frames (PNG)
rendered from export v2 (light and dark) at the designed widths (1280px and 375px), a per-screen README (layout,
states, what each role sees, and where the prototype differs from the database) and a token sheet as
CSS custom properties. No app code changes. The export is also kept verbatim under
`docs/design/source/` so the owner can reopen the prototype. The owner approved it with changes (decision #3059): v2 export as source, light and dark, four conditions,
database SKU format.

## Screenshots
`docs/design/frames/`: sign in, stock list (plus empty state), unit detail, receive stock, token
sheet and component sheet. Index in `docs/design/README.md`.

## Files Changed
- `docs/design/README.md`: one section per screen, the prototype-vs-database differences, frame index.
- `docs/design/tokens.md`: colour, type, spacing and radius tokens (light and dark sets, theme toggle behaviour, the dark placeholder deviation).
- `docs/design/frames/*.png`: 24 frames, one per screen, role, theme and width in the export.
- `docs/design/source/`: the export (`Unit Stock App.dc.html`, `Unit Stock.dc.html`, `support.js`).
- `eslint.config.mjs`: ignore `docs/design/source/**` (the export's generated runtime fails the lint rules).

## Migration Notes
None.

## Rollout
None needed.

## How to Access
Open `docs/design/README.md`. To run the prototype: `python3 -m http.server --directory docs/design/source`
and open `Unit Stock App.dc.html`.

## Acceptance Evidence
- [x] Frames committed to `docs/design/frames/`.
- [x] `docs/design/README.md`: one section per screen, with layout, states and what each role sees.
- [x] `docs/design/tokens.md`: colour, type, spacing and radius as CSS custom properties.
- [x] Owner approval: decision #3059, approve with changes, all folded in.

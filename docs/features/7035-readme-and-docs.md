# Task #7035 — demo-build T12: README, decision record index, screenshots and final AGENTS.md

## Summary
The README a visitor reads first (what it is, live demo and logins, architecture, role matrix, how RLS
is tested, running locally, CI and deploy, a "How this was built" section with the `<!-- BUILD-STATS -->`
placeholder), an index of the decision records, a final pass on `AGENTS.md`, and the screenshots
guide. **The screenshots themselves are not captured**: the demo does not resolve from the fleet host
and no browser is installed, so `docs/screenshots/README.md` lists exactly what to take and under which
names.

## Screenshots
None yet (see above).

## Files Changed
- `README.md`: rewritten.
- `docs/decisions/README.md`: new index of 0001 to 0003.
- `docs/screenshots/README.md`: new; what to capture, as whom, at which size, and the status.
- `AGENTS.md`: a "Where things are" section, the design rule made current, the decision-record rule.

## Migration Notes
None.

## Rollout
- who: owner
  where: https://unit.tinkerage.dev, once hosting is set up (docs/hosting.md)
  do: take the screenshots listed in docs/screenshots/README.md into docs/screenshots/, add them to the README's Screenshots section, and fill in `<!-- BUILD-STATS -->`
  check: the images show in the README on GitHub and show only the invented demo data

## How to Access
Open `README.md` on the repository's front page.

## Acceptance Evidence
- [x] README sections: what it is, demo link and three logins, architecture, role matrix, RLS testing, local run, CI and deploy, "How this was built" with the placeholder
- [ ] Screenshots light and dark, desktop and phone: not done, no reachable deployment or browser
- [x] `docs/decisions/README.md` indexes the records
- [x] `AGENTS.md` matches what was built

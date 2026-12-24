# Task #9336 — Give the stock list, unit and receive pages their own tab titles

## Summary
The three signed-in pages shared the root layout's tab title. They now read `Stock · Unit Stock`,
`Receive stock · Unit Stock` and `<SKU> · Unit Stock`. The unit page takes the SKU from the address,
with no database read, so a well-formed SKU that is not found still shows that SKU in the tab. An
address that is not a SKU keeps the site's default title.

## Files Changed
- `app/(app)/stock/page.tsx`, `app/(app)/stock/receive/page.tsx`: static `metadata`
- `app/(app)/stock/[sku]/page.tsx`: `generateMetadata` from the route params
- `test/page-titles.test.ts`: unit test
- `docs/design/README.md`: decision line

## Migration Notes
None.

## Rollout
None needed.

## How to Access
Open the stock list, a unit's page or the receive page and read the browser tab.

## Acceptance Evidence
- [x] Each of the three pages has its own title, covered by a unit test (`test/page-titles.test.ts`)
- [x] CI commands pass locally (typecheck, lint, test, build)
- [ ] Merged: happens at review

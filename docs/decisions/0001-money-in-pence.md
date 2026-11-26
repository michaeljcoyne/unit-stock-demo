# 0001: Money is integer pence

**Status:** accepted

## Context
Every unit has a cost and a price, and managers see the margin between them. Floating-point
numbers cannot hold most decimal amounts exactly (0.1 + 0.2 is not 0.3), so sums and margins
drift by fractions of a penny, and `numeric` in Postgres turns into strings or floats on the way to
TypeScript.

## Decision
Store and pass every amount as a whole number of pence: `integer` columns in Postgres
(`cost_pence`, `price_pence`, with `check (... >= 0)`), and a `number` of pence in TypeScript.
Column names end in `_pence`. Format to pounds only when displaying, never in the database.

## Consequences
- Arithmetic is exact, and the database rejects negative or fractional amounts.
- `integer` caps an amount at about £21 million, far above any single furniture unit.
- Every input form converts pounds typed by staff to pence at the edge, with validation.

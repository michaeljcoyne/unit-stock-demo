# Decision records

One short file per lasting choice, numbered in the order they were made. Each has a **Context** (why it
needed deciding), the **Decision** and its **Consequences**. A record is not edited once accepted: a
later one replaces it and says so.

| # | Decision | Status |
|---|---|---|
| [0001](0001-money-in-pence.md) | Money is integer pence, in the database and in TypeScript | accepted |
| [0002](0002-append-only-audit.md) | Every unit change is recorded in an append-only history, written by a trigger | accepted |
| [0003](0003-rls-is-the-authorisation-layer.md) | Row-level security is the authorisation layer; cost and history are read through views | accepted |
| [0004](0004-build-tooling-outside-the-repo.md) | Build-fleet tooling is not committed; the code is MIT-licensed | accepted |
| [0005](0005-security-response-headers.md) | Security response headers on every route; the CSP is frame-ancestors only | accepted |
| [0006](0006-demo-accounts-are-locked-by-a-trigger.md) | A trigger on `auth.users` keeps the shared demo accounts' password and email | accepted |

Smaller choices made while building the screens, where the design reference was silent, are one line
each in [../design/README.md](../design/README.md) under "Decisions made while building".

To add a record, copy the shape of an existing one, take the next number and add a row above.

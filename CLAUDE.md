# CLAUDE.md

Read [AGENTS.md](AGENTS.md) first. It holds the business rules, the stack, the working rules and the
commands for anyone changing this repository, human or AI agent; nothing here overrides it.

Before asking for review, run the same checks as CI:

```bash
npm ci && npm run typecheck && npm run lint && npm test && npm run build
```

# unit-stock

Stock system for **Millbrook Furniture Outlet**, a fictional furniture clearance retailer where every
item is a one-off unit. Next.js 16 App Router, TypeScript, Supabase (Postgres with row-level
security per staff role), Vercel, GitHub Actions.

Work in progress. See [AGENTS.md](AGENTS.md) for the business rules, stack and working rules.

```bash
npm ci
cp .env.example .env.local   # then fill in the Supabase URL and anon key
npm run dev
```

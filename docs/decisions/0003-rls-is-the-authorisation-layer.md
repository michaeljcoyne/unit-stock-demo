# 0003: Row-level security is the authorisation layer

**Status:** accepted

## Context
Each staff role may see and do different things (`AGENTS.md`, Business rules): managers
everything; sales only their own site's units, never cost, and only reserve, release and sell;
warehouse every site, receive and move, never sell or reprice. The app talks to Supabase with the
anon key and the user's session, so anything the database allows, a user can do by hand with the
same session. Hiding buttons is not a control.

## Decision
- **Row scope by RLS policy.** Every table has RLS on. `units` select and update are allowed for
  managers and warehouse everywhere and for sales where `site_id` is their own; insert for managers
  and warehouse. Staff can read every site and staff profile (the history names who made each
  change); a signed-in user with no staff profile sees nothing. There are no delete policies.
  Helper functions `private.staff_role()` and `private.sales_site()` read the profile
  (`security definer`, in a `private` schema the API does not expose).
- **Cost hidden by column privileges, not a `units_sales` view.** API roles hold `select` on every
  `units` column except `cost_pence`. A sales view would not have been enough: the stock functions
  are `security invoker`, so callers need privileges on `units` itself, and with those a sales user
  could read cost straight from the table. Column privileges are the same for every signed-in user,
  so cost comes back through `unit_costs` (unit id, cost), a view owned by `postgres` that returns
  rows only to managers and warehouse. Warehouse sees cost because they book units in at cost.
- **History through a view too.** `unit_events` states include `cost_pence` (the `received` event
  holds the full row), so API roles cannot read `unit_events` at all. `unit_history` returns the
  events of the units the user can see, with `cost_pence` removed from the states for sales. Both
  views are `security_barrier`, repeat the `units` select predicate, and are granted `select` only:
  they run with their owner's rights, and `unit_costs` would otherwise be updatable around RLS.
- **Writes are limited to what the stock actions change.** API roles may insert the receive columns
  and update only `price_pence`, `status` and `site_id`. Nobody can delete or truncate units, write
  sites, profiles or events, or change cost, title or SKU through the API.
- **One rulebook for actions.** A policy cannot see the old row, so it cannot tell a reprice from a
  sale. `private.check_unit_action(action, from_status)` holds the rules (which roles may take each
  action, from which statuses). The stock functions (`receive_unit`, `move_unit`, `reprice_unit`,
  `reserve_unit`, `release_unit`, `sell_unit`, `write_off_unit`) call it for clear errors, and a
  `before insert or update` trigger on `units` calls it for every changed row, so a raw `update`
  meets the same rules. Role checks apply to the API roles; the state machine applies to everyone,
  the table owner included.
- **Stable error codes.** SQLSTATE class `US`, message prefixed with the name: `US001`
  `unit_not_found` (no such unit, or not one you can see), `US002` `invalid_status`, `US003`
  `not_permitted`, `US004` `not_staff`, `US005` `invalid_input` (the field or constraint name in
  `detail`). The app maps these codes, not message text.

## Consequences
- The app cannot `select *` from `units`; queries name their columns and join `unit_costs` for
  cost. A forgotten column list fails loudly rather than leaking cost.
- Sales cannot tell "another site's unit" from "no such unit": both are `unit_not_found`.
- Two views run with owner rights and repeat the row predicate; a change to who sees which units
  must change the `units` policies and both views together. The RLS tests cover all three.
- The suite runs in-process on PGlite by default and on a real Postgres with `TEST_DATABASE_URL`;
  the `db` CI job runs it on Postgres 17.
- `service_role` bypasses RLS and keeps its grants. It is for CI jobs (seeding, resets) only and is
  never in the app's environment.

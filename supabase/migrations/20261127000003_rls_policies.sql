-- Row-level security and privileges: Postgres is the authorisation layer.
--
-- Roles (staff_profiles.role):
--   manager    every unit at every site, sees cost.
--   sales      units at their own site only, never sees cost.
--   warehouse  every unit at every site, sees cost (they book units in at cost).
-- Which *changes* each role may make (reprice, sell, ...) needs the old row, which a policy cannot
-- see: the units guard trigger in the next migration checks that.
--
-- Cost is hidden with column privileges: API roles hold no SELECT on units.cost_pence, and
-- unit_events (whose states include cost) is not readable at all. Two views owned by postgres add
-- them back for whoever may see them: unit_costs and unit_history. They run with the owner's
-- rights, so each repeats the row predicate of the units select policy.

create schema private;
revoke all on schema private from public;
grant usage on schema private to authenticated, service_role;

-- The signed-in user's staff role, or null for anyone without a profile.
-- security definer so policies can read staff_profiles without recursing into its own policy.
create function private.staff_role()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select role from public.staff_profiles where user_id = auth.uid()
$$;

-- The site a sales user is limited to; null for every other role.
create function private.sales_site()
returns smallint
language sql
stable
security definer
set search_path = ''
as $$
  select site_id from public.staff_profiles where user_id = auth.uid() and role = 'sales'
$$;

revoke all on function private.staff_role() from public;
revoke all on function private.sales_site() from public;
grant execute on function private.staff_role(), private.sales_site() to authenticated, service_role;

-- Privileges. The Supabase defaults grant ALL to anon and authenticated on every public table,
-- sequence and function; start from nothing and grant back only what the app needs.
-- service_role keeps its grants: it bypasses RLS and is only used by CI jobs, never by the app.

revoke all on public.sites, public.staff_profiles, public.units, public.unit_events
  from anon, authenticated;
revoke all on sequence public.unit_sku_seq from anon, authenticated;
revoke all on function public.next_unit_sku() from public, anon, authenticated;

grant select on public.sites, public.staff_profiles to authenticated;

-- Every units column except cost_pence. Writes are limited to what the stock actions change;
-- sku, created_at and updated_at come from defaults and triggers.
grant select (id, sku, title, category, condition, price_pence, status, site_id, created_at, updated_at)
  on public.units to authenticated;
grant insert (title, category, condition, cost_pence, price_pence, site_id)
  on public.units to authenticated;
grant update (price_pence, status, site_id) on public.units to authenticated;
-- The sku default draws from the sequence as the inserting user.
grant usage on sequence public.unit_sku_seq to authenticated;
grant execute on function public.next_unit_sku() to authenticated;

-- Policies. Only authenticated staff get any: anon has no privileges, and a signed-in user with
-- no staff profile has a null role, which every policy below refuses.
-- Calls are wrapped in (select ...) so Postgres runs them once per statement, not once per row.

create policy sites_select_staff on public.sites
  for select to authenticated
  using ((select private.staff_role()) is not null);

-- Staff see every profile: the history timeline names who made each change.
create policy staff_profiles_select_staff on public.staff_profiles
  for select to authenticated
  using ((select private.staff_role()) is not null);

create policy units_select on public.units
  for select to authenticated
  using (
    (select private.staff_role()) in ('manager', 'warehouse')
    or site_id = (select private.sales_site())
  );

create policy units_insert on public.units
  for insert to authenticated
  with check ((select private.staff_role()) in ('manager', 'warehouse'));

-- with check as well as using: sales cannot push a unit out of their own site.
create policy units_update on public.units
  for update to authenticated
  using (
    (select private.staff_role()) in ('manager', 'warehouse')
    or site_id = (select private.sales_site())
  )
  with check (
    (select private.staff_role()) in ('manager', 'warehouse')
    or site_id = (select private.sales_site())
  );

-- No delete policy on units and no policies on unit_events: with RLS on, that is deny-all.

-- Cost of each unit, for managers and warehouse.
create view public.unit_costs
with (security_barrier)
as
  select u.id as unit_id, u.cost_pence
  from public.units u
  where (select private.staff_role()) in ('manager', 'warehouse');

-- The audit trail of every unit the user can see, with cost removed from the states for sales.
create view public.unit_history
with (security_barrier)
as
  select
    e.id,
    e.unit_id,
    e.actor,
    e.kind,
    case when (select private.staff_role()) in ('manager', 'warehouse')
      then e.from_state else e.from_state - 'cost_pence' end as from_state,
    case when (select private.staff_role()) in ('manager', 'warehouse')
      then e.to_state else e.to_state - 'cost_pence' end as to_state,
    e.at
  from public.unit_events e
  join public.units u on u.id = e.unit_id
  where (select private.staff_role()) in ('manager', 'warehouse')
    or u.site_id = (select private.sales_site());

-- Both views run as their owner, and unit_costs is simple enough to be auto-updatable: an UPDATE
-- through it would bypass RLS. Read-only, and only for signed-in users.
revoke all on public.unit_costs, public.unit_history from anon, authenticated, service_role;
grant select on public.unit_costs, public.unit_history to authenticated, service_role;

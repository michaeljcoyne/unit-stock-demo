-- Demo data for Millbrook Furniture Outlet. Every name here is invented.
--
-- Loads the three sites, the three demo staff profiles, 150 one-off units across seven categories
-- and four conditions, and about four months of history (received, moved, repriced, reserved,
-- released, sold, written off). Money is integer pence.
--
-- The data is deterministic: nothing here calls random(). The same unit number always gets the
-- same title, condition, site, price and fate (the choices come from md5 of the unit number), so
-- loading it into empty stock always gives the same units, SKUs and event sequence. Only the
-- timestamps move: they are spread over the last 120 days counting back from the moment of loading.
--
-- Loads into EMPTY stock only (it refuses otherwise). scripts/reset-demo.mjs empties the stock and
-- restarts the SKU sequence first, then runs this file, so a reset always lands on the same state.
-- The staff profiles attach to the demo auth users by email; a user that does not exist yet is
-- skipped (the reset script creates them first), and its events are then recorded without an actor.
--
-- One DO block, so it is a single statement: it applies completely or not at all, and the two
-- triggers it switches off while it back-dates history are always switched back on. It switches
-- them off because unit_events is append-only and units.updated_at is stamped by a trigger
-- (supabase/migrations 0001 and 0002); this is the one place that may rewrite history, for
-- invented data, and it runs with the table owner's rights.

do $seed$
begin
  if exists (select 1 from public.units) then
    raise exception 'seed.sql loads into empty stock, but public.units has rows. Use scripts/reset-demo.mjs, which empties it first.';
  end if;

  insert into public.sites (code, name, kind) values
    ('MIL', 'Millbrook', 'store'),
    ('EAS', 'Eastgate', 'store'),
    ('RIV', 'Riverside Warehouse', 'warehouse')
  on conflict (code) do nothing;

  -- The demo accounts (docs/demo.md). Emails match scripts/reset-demo.mjs.
  insert into public.staff_profiles (user_id, username, display_name, role, site_id)
  select u.id, d.username, d.display_name, d.role, s.id
  from (values
    ('demo_manager@staff.millbrook.invalid', 'demo_manager', 'Dana Okafor', 'manager', null),
    ('demo_sales@staff.millbrook.invalid', 'demo_sales', 'Tom Reid', 'sales', 'MIL'),
    ('demo_warehouse@staff.millbrook.invalid', 'demo_warehouse', 'Sam Patel', 'warehouse', 'RIV')
  ) as d (email, username, display_name, role, site_code)
  join auth.users u on u.email = d.email
  left join public.sites s on s.code = d.site_code
  on conflict (user_id) do update set
    username = excluded.username,
    display_name = excluded.display_name,
    role = excluded.role,
    site_id = excluded.site_id;

  -- One row per unit with everything decided up front. 42 models in 4 finishes make 168 distinct
  -- titles; the first 150 are used. A unit is listed at a share of the model's full price set by its
  -- condition, ending in 99p; cost is 45 to 70 percent of the listed price, so a markdown of 10
  -- percent still leaves a margin.
  create temp table seed_units as
  with models (n, category, title, base_pence) as (values
    (1, 'Sofas', 'Harlow 3-seater sofa', 79900),
    (2, 'Sofas', 'Ashby 2-seater sofa', 54900),
    (3, 'Sofas', 'Brindle corner sofa', 119900),
    (4, 'Sofas', 'Cobham recliner armchair', 44900),
    (5, 'Sofas', 'Dunmore sofa bed', 69900),
    (6, 'Sofas', 'Eskdale footstool', 12900),
    (7, 'Chairs', 'Fenwick office chair', 14900),
    (8, 'Chairs', 'Garrow desk chair', 9900),
    (9, 'Chairs', 'Halden accent chair', 22900),
    (10, 'Chairs', 'Ingram rocking chair', 18900),
    (11, 'Chairs', 'Jessop bar stool', 6900),
    (12, 'Chairs', 'Kelby folding chair', 3900),
    (13, 'Tables', 'Lowick coffee table', 17900),
    (14, 'Tables', 'Marlow side table', 8900),
    (15, 'Tables', 'Netley console table', 21900),
    (16, 'Tables', 'Oakham writing desk', 25900),
    (17, 'Tables', 'Pelham nest of tables', 15900),
    (18, 'Tables', 'Quarley dressing table', 23900),
    (19, 'Dining', 'Rydal 6-seat dining table', 49900),
    (20, 'Dining', 'Sedley 4-seat dining table', 32900),
    (21, 'Dining', 'Thorne dining chair', 7900),
    (22, 'Dining', 'Ullswater extending table', 64900),
    (23, 'Dining', 'Vesey sideboard', 38900),
    (24, 'Dining', 'Wexcombe dining bench', 11900),
    (25, 'Storage', 'Yarrow 5-shelf bookcase', 12900),
    (26, 'Storage', 'Zetland wardrobe', 54900),
    (27, 'Storage', 'Alder chest of drawers', 31900),
    (28, 'Storage', 'Beckett shoe cabinet', 8900),
    (29, 'Storage', 'Calder TV unit', 18900),
    (30, 'Storage', 'Dalby storage ottoman', 9900),
    (31, 'Beds', 'Elmstead double bed frame', 34900),
    (32, 'Beds', 'Foxley king bed frame', 44900),
    (33, 'Beds', 'Garston single bed', 19900),
    (34, 'Beds', 'Hartley bunk bed', 39900),
    (35, 'Beds', 'Iver ottoman bed', 59900),
    (36, 'Beds', 'Jarrow headboard', 12900),
    (37, 'Outdoor', 'Kestrel 4-seat patio set', 44900),
    (38, 'Outdoor', 'Lindale garden bench', 15900),
    (39, 'Outdoor', 'Morton sun lounger', 12900),
    (40, 'Outdoor', 'Nuthall bistro set', 18900),
    (41, 'Outdoor', 'Ormside firepit table', 27900),
    (42, 'Outdoor', 'Pickering hammock stand', 9900)
  ),
  finishes (n, finish) as (values (0, 'natural'), (1, 'charcoal'), (2, 'sage'), (3, 'walnut')),
  rolls as (
    select
      i,
      ('x' || substr(md5(i || ':condition'), 1, 7))::bit(28)::int % 100 as r_condition,
      ('x' || substr(md5(i || ':cost'), 1, 7))::bit(28)::int % 26 as r_cost,
      ('x' || substr(md5(i || ':site'), 1, 7))::bit(28)::int % 100 as r_site,
      ('x' || substr(md5(i || ':received'), 1, 7))::bit(28)::int % 100 as r_received,
      ('x' || substr(md5(i || ':status'), 1, 7))::bit(28)::int % 100 as r_status,
      ('x' || substr(md5(i || ':reserved-first'), 1, 7))::bit(28)::int % 100 as r_reserved_first,
      ('x' || substr(md5(i || ':bounced'), 1, 7))::bit(28)::int % 100 as r_bounced,
      ('x' || substr(md5(i || ':markdown'), 1, 7))::bit(28)::int % 100 as r_markdown,
      ('x' || substr(md5(i || ':age'), 1, 7))::bit(28)::int % 115 as r_age
    from generate_series(1, 150) as i
  ),
  priced as (
    select
      r.*,
      m.category,
      m.title || ', ' || f.finish as title,
      case
        when r.r_condition < 30 then 'new'
        when r.r_condition < 55 then 'ex_display'
        when r.r_condition < 80 then 'graded_b'
        else 'graded_c'
      end as condition,
      ((m.base_pence * case
        when r.r_condition < 30 then 85
        when r.r_condition < 55 then 70
        when r.r_condition < 80 then 55
        else 40
      end + 5000) / 10000) * 100 - 1 as price_pence,
      case when r.r_site < 40 then 'MIL' when r.r_site < 70 then 'EAS' else 'RIV' end as final_site
    from rolls r
    join models m on m.n = (r.i - 1) % 42 + 1
    join finishes f on f.n = (r.i - 1) / 42
  ),
  decided as (
    select
      p.*,
      -- Stores sell and reserve; the warehouse only holds stock or writes it off.
      case
        when p.r_status < 58 then 'in_stock'
        when p.r_status < 70 then case when p.final_site = 'RIV' then 'in_stock' else 'reserved' end
        when p.r_status < 92 then case when p.final_site = 'RIV' then 'in_stock' else 'sold' end
        else 'written_off'
      end as final_status
    from priced p
  )
  select
    d.i,
    d.title,
    d.category,
    d.condition,
    (d.price_pence * (45 + d.r_cost)) / 100 as cost_pence,
    d.price_pence,
    -- A 10 percent markdown on about three units in ten, always ending in 99p.
    case when d.r_markdown < 30 then ((d.price_pence + 1) / 100 * 9 / 10) * 100 - 1 end as markdown_pence,
    -- Most store stock is booked in at the warehouse first and moved out.
    case when d.final_site <> 'RIV' and d.r_received < 55 then 'RIV' else d.final_site end as initial_site,
    d.final_site,
    d.final_status,
    d.final_status = 'sold' and d.r_reserved_first < 40 as via_reserved,
    d.final_status = 'in_stock' and d.r_bounced < 8 and d.final_site <> 'RIV' as bounced,
    date_trunc('hour', now()) - make_interval(days => 5 + d.r_age, hours => d.i % 9) as created_at,
    null::bigint as unit_id
  from decided d;

  with inserted as (
    insert into public.units (title, category, condition, cost_pence, price_pence, site_id, created_at)
    select s.title, s.category, s.condition, s.cost_pence, s.price_pence, si.id, s.created_at
    from seed_units s
    join public.sites si on si.code = s.initial_site
    order by s.i
    returning id, title
  )
  update seed_units s set unit_id = inserted.id from inserted where inserted.title = s.title;

  -- Each step is its own statement so the audit trigger records one event per step, in order:
  -- move, reprice (only while in stock), reserve, release, then the final sale or write-off.
  update public.units u set site_id = si.id
  from seed_units s join public.sites si on si.code = s.final_site
  where u.id = s.unit_id and s.initial_site <> s.final_site;

  update public.units u set price_pence = s.markdown_pence
  from seed_units s
  where u.id = s.unit_id and s.markdown_pence is not null;

  update public.units u set status = 'reserved'
  from seed_units s
  where u.id = s.unit_id and (s.final_status = 'reserved' or s.bounced or s.via_reserved);

  update public.units u set status = 'in_stock'
  from seed_units s
  where u.id = s.unit_id and s.bounced;

  update public.units u set status = 'sold'
  from seed_units s
  where u.id = s.unit_id and s.final_status = 'sold';

  update public.units u set status = 'written_off'
  from seed_units s
  where u.id = s.unit_id and s.final_status = 'written_off';

  -- The steps above all happened "now". Spread each unit's events from its creation to the present
  -- and attribute them to the demo staff (null if the profile is missing).
  alter table public.unit_events disable trigger unit_events_no_update_or_delete;

  with numbered as (
    select
      e.id,
      e.kind,
      s.i,
      s.final_site,
      s.created_at,
      row_number() over (partition by e.unit_id order by e.id) as k,
      count(*) over (partition by e.unit_id) as n
    from public.unit_events e
    join seed_units s on s.unit_id = e.unit_id
  )
  update public.unit_events e set
    at = n.created_at + (now() - n.created_at) * (n.k - 1)::float8 / n.n::float8,
    actor = (
      select p.user_id from public.staff_profiles p
      where p.username = case
        when n.kind = 'received' then case when n.i % 2 = 0 then 'demo_manager' else 'demo_warehouse' end
        when n.kind = 'moved' then 'demo_warehouse'
        when n.kind in ('repriced', 'written_off') then 'demo_manager'
        when n.final_site = 'MIL' then 'demo_sales'
        else 'demo_manager'
      end
    )
  from numbered n
  where e.id = n.id;

  alter table public.unit_events enable trigger unit_events_no_update_or_delete;

  alter table public.units disable trigger units_touch_updated_at;

  update public.units u set updated_at = last_event.at
  from (select unit_id, max(at) as at from public.unit_events group by unit_id) last_event
  where last_event.unit_id = u.id;

  alter table public.units enable trigger units_touch_updated_at;

  drop table seed_units;
end;
$seed$;

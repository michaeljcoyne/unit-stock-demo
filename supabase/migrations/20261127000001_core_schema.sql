-- Core schema: sites, staff profiles and stock units.
-- Every item is a one-off unit with its own SKU. Money is integer pence.
-- RLS is switched on for every table here; the policies arrive in a later migration,
-- so until then only the table owner can read or write.

create table public.sites (
  id smallint generated always as identity primary key,
  code text not null unique,
  name text not null,
  kind text not null,
  constraint sites_code_format check (code ~ '^[A-Z]{3}$'),
  constraint sites_name_not_blank check (btrim(name) <> ''),
  constraint sites_kind_valid check (kind in ('store', 'warehouse'))
);

create table public.staff_profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  username text not null unique,
  display_name text not null,
  role text not null,
  site_id smallint references public.sites (id),
  constraint staff_profiles_username_format check (username ~ '^[a-z0-9_]{3,32}$'),
  constraint staff_profiles_display_name_not_blank check (btrim(display_name) <> ''),
  constraint staff_profiles_role_valid check (role in ('manager', 'sales', 'warehouse')),
  -- Sales staff only see their own site, so they must have one.
  constraint staff_profiles_sales_has_site check (role <> 'sales' or site_id is not null)
);

create sequence public.unit_sku_seq as bigint start with 1;

-- MB-000001, MB-000002, ... widening past six digits rather than truncating.
create function public.next_unit_sku()
returns text
language sql
volatile
set search_path = ''
as $$
  select 'MB-' || lpad(n::text, greatest(6, length(n::text)), '0')
  from (select nextval('public.unit_sku_seq') as n) as s;
$$;

create table public.units (
  id bigint generated always as identity primary key,
  sku text not null unique default public.next_unit_sku(),
  title text not null,
  category text not null,
  condition text not null,
  cost_pence integer not null,
  price_pence integer not null,
  status text not null default 'in_stock',
  site_id smallint not null references public.sites (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint units_sku_format check (sku ~ '^MB-[0-9]{6,}$'),
  constraint units_title_not_blank check (btrim(title) <> ''),
  constraint units_category_not_blank check (btrim(category) <> ''),
  constraint units_condition_valid check (condition in ('new', 'ex_display', 'graded')),
  constraint units_cost_pence_non_negative check (cost_pence >= 0),
  constraint units_price_pence_non_negative check (price_pence >= 0),
  constraint units_status_valid check (status in ('in_stock', 'reserved', 'sold', 'written_off'))
);

create index units_site_id_idx on public.units (site_id);
create index units_status_idx on public.units (status);

create function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger units_touch_updated_at
  before update on public.units
  for each row execute function public.touch_updated_at();

alter table public.sites enable row level security;
alter table public.staff_profiles enable row level security;
alter table public.units enable row level security;

-- Append-only audit trail for units.
-- A trigger on units writes exactly one event per inserted or changed row. Nobody may update,
-- delete or truncate events: the privileges are revoked from every API role, and a trigger
-- raises for anyone who still holds them (the table owner, a superuser).

create table public.unit_events (
  id bigint generated always as identity primary key,
  unit_id bigint not null references public.units (id) on delete restrict,
  actor uuid,
  kind text not null,
  from_state jsonb,
  to_state jsonb not null,
  at timestamptz not null default now(),
  constraint unit_events_kind_valid check (
    kind in ('received', 'moved', 'repriced', 'reserved', 'released', 'sold', 'written_off', 'edited')
  )
);

create index unit_events_unit_id_at_idx on public.unit_events (unit_id, at);

alter table public.unit_events enable row level security;

revoke insert, update, delete, truncate on public.unit_events
  from public, anon, authenticated, service_role;

create function public.forbid_unit_event_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'unit_events is append-only: % is not allowed', lower(tg_op)
    using errcode = 'insufficient_privilege';
end;
$$;

create trigger unit_events_no_update_or_delete
  before update or delete on public.unit_events
  for each row execute function public.forbid_unit_event_change();

create trigger unit_events_no_truncate
  before truncate on public.unit_events
  for each statement execute function public.forbid_unit_event_change();

-- Records one event per unit row. The kind follows the most significant change: a status change
-- first, then a site change (moved), then a price change (repriced), else 'edited'.
-- from_state/to_state hold only the columns that changed (the full row on insert).
-- security definer: callers cannot insert events themselves, the trigger does it for them.
create function public.record_unit_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  tracked constant text[] := array[
    'sku', 'title', 'category', 'condition', 'cost_pence', 'price_pence', 'status', 'site_id'
  ];
  old_row jsonb;
  new_row jsonb := to_jsonb(new);
  from_state jsonb := '{}';
  to_state jsonb := '{}';
  col text;
  event_kind text;
begin
  if tg_op = 'INSERT' then
    foreach col in array tracked loop
      to_state := to_state || jsonb_build_object(col, new_row -> col);
    end loop;
    insert into public.unit_events (unit_id, actor, kind, from_state, to_state)
    values (new.id, auth.uid(), 'received', null, to_state);
    return null;
  end if;

  old_row := to_jsonb(old);
  foreach col in array tracked loop
    if old_row -> col is distinct from new_row -> col then
      from_state := from_state || jsonb_build_object(col, old_row -> col);
      to_state := to_state || jsonb_build_object(col, new_row -> col);
    end if;
  end loop;

  if to_state = '{}' then
    return null; -- nothing tracked changed, so nothing happened
  end if;

  event_kind := case
    when to_state ? 'status' then
      case new.status
        when 'reserved' then 'reserved'
        when 'sold' then 'sold'
        when 'written_off' then 'written_off'
        else 'released'
      end
    when to_state ? 'site_id' then 'moved'
    when to_state ? 'price_pence' then 'repriced'
    else 'edited'
  end;

  insert into public.unit_events (unit_id, actor, kind, from_state, to_state)
  values (new.id, auth.uid(), event_kind, from_state, to_state);
  return null;
end;
$$;

revoke execute on function public.record_unit_event() from public, anon, authenticated;

create trigger units_record_event
  after insert or update on public.units
  for each row execute function public.record_unit_event();

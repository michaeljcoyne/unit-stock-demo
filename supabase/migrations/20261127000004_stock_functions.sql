-- Stock actions: receive, move, reprice, reserve, release, sell and write off.
--
-- One rulebook, private.check_unit_action, says which role may take each action and from which
-- status. The public functions call it for clear errors, and a before-insert-or-update trigger on
-- units calls it again for every row change, so a raw UPDATE through the API meets the same rules
-- as the functions. The functions are security invoker: RLS and column privileges still apply.
--
-- Errors carry a stable SQLSTATE (class US, "unit stock") and a message starting with its name:
--   US001 unit_not_found  no such unit, or not one the user can see
--   US002 invalid_status  the unit's status does not allow the action
--   US003 not_permitted   the user's role may not take the action
--   US004 not_staff       the signed-in user has no staff profile
--   US005 invalid_input   a bad argument (negative price, unknown site, no change); detail names it
--
-- State machine:
--   in_stock -> reserved (reserve), sold (sell), written_off (write off)
--   reserved -> in_stock (release), sold (sell)
--   sold, written_off: final
-- A unit can be moved while in stock or reserved, and repriced only while in stock.

create function private.check_unit_action(action text, from_status text)
returns void
language plpgsql
stable
set search_path = ''
as $$
declare
  roles text[];
  statuses text[];
  staff_role text;
  verb constant text := replace(action, '_', ' ');
begin
  case action
    when 'receive' then roles := '{manager,warehouse}';
    when 'move' then roles := '{manager,warehouse}'; statuses := '{in_stock,reserved}';
    when 'reprice' then roles := '{manager}'; statuses := '{in_stock}';
    when 'reserve' then roles := '{manager,sales}'; statuses := '{in_stock}';
    when 'release' then roles := '{manager,sales}'; statuses := '{reserved}';
    when 'sell' then roles := '{manager,sales}'; statuses := '{in_stock,reserved}';
    when 'write_off' then roles := '{manager}'; statuses := '{in_stock}';
  end case;

  -- Roles are checked for API sessions only. The table owner and service_role (migrations, seed,
  -- CI) are trusted, but still follow the state machine.
  if current_user in ('anon', 'authenticated') then
    staff_role := private.staff_role();
    if staff_role is null then
      raise exception 'not_staff: this account has no staff profile' using errcode = 'US004';
    end if;
    if not staff_role = any (roles) then
      raise exception 'not_permitted: % staff cannot % units', staff_role, verb using errcode = 'US003';
    end if;
  end if;

  if statuses is not null and not from_status = any (statuses) then
    raise exception 'invalid_status: cannot % a unit that is %', verb, replace(from_status, '_', ' ')
      using errcode = 'US002';
  end if;
end;
$$;

-- Maps each row change to the actions it amounts to and checks every one.
create function private.guard_unit_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    perform private.check_unit_action('receive', null);
    return new;
  end if;

  -- An unknown status is left to the units_status_valid constraint.
  if new.status is distinct from old.status
     and new.status in ('in_stock', 'reserved', 'sold', 'written_off') then
    perform private.check_unit_action(
      case new.status
        when 'reserved' then 'reserve'
        when 'in_stock' then 'release'
        when 'sold' then 'sell'
        else 'write_off'
      end,
      old.status
    );
  end if;
  if new.site_id is distinct from old.site_id then
    perform private.check_unit_action('move', old.status);
  end if;
  if new.price_pence is distinct from old.price_pence then
    perform private.check_unit_action('reprice', old.status);
  end if;
  return new;
end;
$$;

create trigger units_guard_change
  before insert or update on public.units
  for each row execute function private.guard_unit_change();

-- Locks a unit the user can see and returns what the actions check; raises unit_not_found.
create function private.lock_unit(unit_id bigint, out status text, out site_id smallint, out price_pence integer)
language plpgsql
set search_path = ''
as $$
begin
  select u.status, u.site_id, u.price_pence into status, site_id, price_pence
  from public.units u
  where u.id = lock_unit.unit_id
  for update;
  if not found then
    raise exception 'unit_not_found: no unit % that you can see', unit_id using errcode = 'US001';
  end if;
end;
$$;

create function private.set_unit_status(unit_id bigint, action text, to_status text)
returns void
language plpgsql
set search_path = ''
as $$
begin
  perform private.check_unit_action(action, (private.lock_unit(set_unit_status.unit_id)).status);
  update public.units u set status = to_status where u.id = set_unit_status.unit_id;
end;
$$;

-- Books in a new unit, in stock. Returns its SKU.
create function public.receive_unit(
  title text,
  category text,
  condition text,
  cost_pence integer,
  price_pence integer,
  site_id integer
)
returns text
language plpgsql
security invoker
set search_path = ''
as $$
declare
  new_sku text;
  bad_field text;
begin
  perform private.check_unit_action('receive', null);
  if not exists (select 1 from public.sites s where s.id = receive_unit.site_id) then
    raise exception 'invalid_input: no site %', receive_unit.site_id
      using errcode = 'US005', detail = 'site_id';
  end if;
  insert into public.units (title, category, condition, cost_pence, price_pence, site_id)
  values (
    receive_unit.title, receive_unit.category, receive_unit.condition,
    receive_unit.cost_pence, receive_unit.price_pence, receive_unit.site_id
  )
  returning sku into new_sku;
  return new_sku;
exception
  when check_violation or not_null_violation then
    get stacked diagnostics bad_field = constraint_name;
    if bad_field = '' then
      get stacked diagnostics bad_field = column_name;
    end if;
    raise exception 'invalid_input: %', sqlerrm using errcode = 'US005', detail = bad_field;
end;
$$;

create function public.move_unit(unit_id bigint, site_id integer)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  unit record := private.lock_unit(move_unit.unit_id);
begin
  perform private.check_unit_action('move', unit.status);
  if not exists (select 1 from public.sites s where s.id = move_unit.site_id) then
    raise exception 'invalid_input: no site %', move_unit.site_id
      using errcode = 'US005', detail = 'site_id';
  end if;
  if unit.site_id = move_unit.site_id then
    raise exception 'invalid_input: the unit is already at that site'
      using errcode = 'US005', detail = 'site_id';
  end if;
  update public.units u set site_id = move_unit.site_id where u.id = move_unit.unit_id;
end;
$$;

create function public.reprice_unit(unit_id bigint, price_pence integer)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  unit record := private.lock_unit(reprice_unit.unit_id);
begin
  perform private.check_unit_action('reprice', unit.status);
  if reprice_unit.price_pence is null or reprice_unit.price_pence < 0 then
    raise exception 'invalid_input: a price must be zero or more pence'
      using errcode = 'US005', detail = 'price_pence';
  end if;
  if unit.price_pence = reprice_unit.price_pence then
    raise exception 'invalid_input: the unit already has that price'
      using errcode = 'US005', detail = 'price_pence';
  end if;
  update public.units u set price_pence = reprice_unit.price_pence where u.id = reprice_unit.unit_id;
end;
$$;

create function public.reserve_unit(unit_id bigint)
returns void
language sql
security invoker
set search_path = ''
begin atomic
  select private.set_unit_status(reserve_unit.unit_id, 'reserve', 'reserved');
end;

create function public.release_unit(unit_id bigint)
returns void
language sql
security invoker
set search_path = ''
begin atomic
  select private.set_unit_status(release_unit.unit_id, 'release', 'in_stock');
end;

create function public.sell_unit(unit_id bigint)
returns void
language sql
security invoker
set search_path = ''
begin atomic
  select private.set_unit_status(sell_unit.unit_id, 'sell', 'sold');
end;

create function public.write_off_unit(unit_id bigint)
returns void
language sql
security invoker
set search_path = ''
begin atomic
  select private.set_unit_status(write_off_unit.unit_id, 'write_off', 'written_off');
end;

revoke all on function
  private.check_unit_action(text, text),
  private.guard_unit_change(),
  private.lock_unit(bigint),
  private.set_unit_status(bigint, text, text)
from public;
grant execute on function
  private.check_unit_action(text, text),
  private.lock_unit(bigint),
  private.set_unit_status(bigint, text, text)
to authenticated, service_role;

revoke all on function
  public.receive_unit(text, text, text, integer, integer, integer),
  public.move_unit(bigint, integer),
  public.reprice_unit(bigint, integer),
  public.reserve_unit(bigint),
  public.release_unit(bigint),
  public.sell_unit(bigint),
  public.write_off_unit(bigint)
from public, anon;
grant execute on function
  public.receive_unit(text, text, text, integer, integer, integer),
  public.move_unit(bigint, integer),
  public.reprice_unit(bigint, integer),
  public.reserve_unit(bigint),
  public.release_unit(bigint),
  public.sell_unit(bigint),
  public.write_off_unit(bigint)
to authenticated, service_role;

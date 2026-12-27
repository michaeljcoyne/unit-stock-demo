-- Keeps the three shared demo accounts usable: their password is public (docs/demo.md), and
-- Supabase Auth lets any signed-in user change their own password and email, so one visitor could
-- lock every other visitor out of a role until the nightly reset.
--
-- Auth writes a visitor's change and an admin's change with the same statement as the same
-- database role, so the trigger cannot ask who is calling. It looks at the result instead: a new
-- password hash is accepted only if it is still a hash of the documented password. That lets the
-- nightly reset (which writes a fresh hash of the same password) through, and nothing else.
--
-- To change the documented password, replace private.guard_demo_account() in a new migration,
-- together with lib/auth.ts and scripts/reset-demo.mjs.

-- Already there on Supabase; named here because the function below needs crypt().
create extension if not exists pgcrypto with schema extensions;

-- security definer: Auth's own database role need not have rights on the extensions schema.
create function private.guard_demo_account()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.email is distinct from old.email
    or coalesce(new.email_change, '') not in ('', coalesce(old.email_change, ''))
  then
    raise exception 'the email of a shared demo account cannot be changed'
      using errcode = 'insufficient_privilege';
  end if;

  if new.encrypted_password is distinct from old.encrypted_password
    and (
      coalesce(new.encrypted_password, '') = ''
      or extensions.crypt('millbrook-demo-2026', new.encrypted_password) <> new.encrypted_password
    )
  then
    raise exception 'the password of a shared demo account cannot be changed'
      using errcode = 'insufficient_privilege';
  end if;

  return new;
end;
$$;

revoke all on function private.guard_demo_account() from public;

-- The condition keeps the function out of every other write: Auth updates this row on each sign-in,
-- and other staff accounts are not affected.
create trigger guard_demo_account
  before update on auth.users
  for each row
  when (
    old.email in (
      'demo_manager@staff.millbrook.invalid',
      'demo_sales@staff.millbrook.invalid',
      'demo_warehouse@staff.millbrook.invalid'
    )
    and (
      new.email is distinct from old.email
      or new.email_change is distinct from old.email_change
      or new.encrypted_password is distinct from old.encrypted_password
    )
  )
  execute function private.guard_demo_account();

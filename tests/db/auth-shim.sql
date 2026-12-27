-- Test-only stand-in for the parts of Supabase the migrations rely on. Never a migration:
-- on Supabase these already exist. Applied by tests/db/harness.ts before the migrations.

do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then
    create role anon nologin noinherit;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then
    create role authenticated nologin noinherit;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then
    create role service_role nologin noinherit bypassrls;
  end if;
end;
$$;

create schema if not exists auth;
create schema if not exists extensions;

create table if not exists auth.users (
  id uuid primary key default gen_random_uuid(),
  email text unique,
  encrypted_password varchar(255),
  email_change varchar(255),
  last_sign_in_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz
);

-- Same contract as Supabase: the signed-in user's id from the request's JWT claims, else null.
create or replace function auth.uid()
returns uuid
language sql
stable
as $$
  select (nullif(current_setting('request.jwt.claims', true), '')::json ->> 'sub')::uuid
$$;

grant usage on schema auth to anon, authenticated, service_role;
grant usage on schema public to anon, authenticated, service_role;

-- Supabase's default privileges: every table, sequence and function that postgres creates in
-- public is granted to the API roles. Reproduced here so a missing revoke fails the tests
-- instead of passing because the role never held the privilege.
alter default privileges for role postgres in schema public
  grant all on tables to anon, authenticated, service_role;
alter default privileges for role postgres in schema public
  grant all on sequences to anon, authenticated, service_role;
alter default privileges for role postgres in schema public
  grant all on functions to anon, authenticated, service_role;

-- =====================================================================
-- The Cabin Club: "cabin code" sign-up (no friends' emails needed)
-- Run this ONCE in Supabase > SQL Editor after setup.sql.
-- 1) Change YOUR-CABIN-CODE below to a secret code (8+ characters is best).
-- 2) Click Run. Share the code with your friends privately (e.g. in your group chat).
-- Run it again any time to change the code. People already inside stay inside.
-- =====================================================================

-- people who joined with the cabin code
create table if not exists public.joined(
  uid uuid primary key,
  joined_at timestamptz not null default now()
);
alter table public.joined enable row level security;   -- no policies: not readable through the API

-- the secret code (only its fingerprint is stored)
create table if not exists public.cabin_secret(
  id int primary key default 1 check (id = 1),
  code_hash text not null
);
alter table public.cabin_secret enable row level security;   -- no policies: never readable through the API
insert into public.cabin_secret(id, code_hash)
values (1, encode(sha256(convert_to('YOUR-CABIN-CODE', 'UTF8')), 'hex'))
on conflict (id) do update set code_hash = excluded.code_hash;

-- a member is: an email listed in members (you), or anyone who joined with the code
create or replace function public.is_member() returns boolean
language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.members where lower(email) = lower(auth.jwt()->>'email'))
      or exists(select 1 from public.joined where uid = auth.uid());
$$;

-- join with the code (checked on the server, the code never reaches the browser)
create or replace function public.join_cabin(code text) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return false; end if;
  if encode(sha256(convert_to(trim(code), 'UTF8')), 'hex') = (select code_hash from public.cabin_secret where id = 1) then
    insert into public.joined(uid) values (auth.uid()) on conflict do nothing;
    return true;
  end if;
  return false;
end $$;

-- 'owner', 'member' or null for the signed-in person
create or replace function public.my_role() returns text
language sql stable security definer set search_path = public as $$
  select case
    when exists(select 1 from public.members where lower(email) = lower(auth.jwt()->>'email') and role = 'owner') then 'owner'
    when public.is_member() then 'member'
    else null end;
$$;

grant execute on function public.join_cabin(text) to authenticated;
grant execute on function public.my_role() to authenticated;

-- ============================================================================
-- The Cabin Club: phone notifications
-- Run this once in Supabase > SQL Editor (safe to run again).
-- Needs the "notify" Edge Function (supabase/functions/notify/index.ts).
-- ============================================================================

-- Where to send each phone's notifications. Never readable through the API.
create table if not exists public.push_subs(
  endpoint   text primary key,
  uid        uuid not null,
  p256dh     text not null,
  auth       text not null,
  prefs      jsonb not null default '{}'::jsonb,
  ua         text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.push_subs enable row level security;   -- no policies: only the functions below and the notifier touch it

-- Remembers what was already sent, so nothing is ever sent twice.
create table if not exists public.push_log(key text primary key, at timestamptz not null default now());
alter table public.push_log enable row level security;    -- no policies

-- A phone turns notifications on (or changes which kinds it wants).
create or replace function public.save_push(p_endpoint text, p_p256dh text, p_auth text, p_prefs jsonb, p_ua text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or p_endpoint !~ '^https://' or length(p_endpoint) > 1000 then return; end if;
  insert into public.push_subs(endpoint, uid, p256dh, auth, prefs, ua)
  values (p_endpoint, auth.uid(), p_p256dh, p_auth, coalesce(p_prefs, '{}'::jsonb), left(p_ua, 300))
  on conflict (endpoint) do update set uid = auth.uid(), p256dh = excluded.p256dh, auth = excluded.auth,
    prefs = excluded.prefs, ua = excluded.ua, updated_at = now();
end $$;

-- A phone turns notifications off.
create or replace function public.drop_push(p_endpoint text)
returns void language sql security definer set search_path = public as $$
  delete from public.push_subs where endpoint = p_endpoint and uid = auth.uid();
$$;

grant execute on function public.save_push(text, text, text, jsonb, text), public.drop_push(text) to authenticated;

-- When something worth knowing about is saved, tap the notifier on the shoulder.
-- It only sends the item's address; the notifier reads the item itself and decides.
create extension if not exists pg_net;

create or replace function public.push_ping() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform net.http_post(
    url := 'https://ndvfqzcmpkmutfkbvzie.supabase.co/functions/v1/notify',
    body := jsonb_build_object('path', new.path),
    headers := '{"Content-Type":"application/json"}'::jsonb,
    timeout_milliseconds := 8000);
  return new;
exception when others then
  return new;   -- a notification problem must never stop anyone saving
end $$;

drop trigger if exists docs_push_new on public.docs;
create trigger docs_push_new after insert on public.docs for each row
  when (new.coll in ('posts','expenses','settles','seats','moves','photos'))
  execute function public.push_ping();

drop trigger if exists docs_push_change on public.docs;
create trigger docs_push_change after update on public.docs for each row
  when ((new.coll = 'posts' and (new.data->'decided' is distinct from old.data->'decided'
                                 or new.data->'replies' is distinct from old.data->'replies'))
     or (new.coll = 'seats' and new.data->'car' is distinct from old.data->'car')
     or (new.coll = 'moves' and new.data is distinct from old.data))
  execute function public.push_ping();

-- Trip reminders (times are Toronto time; the schedule itself is in UTC):
--   Wed Dec 16, 7 pm  "Two sleeps to go: tick off your packing list" (only people not packed yet)
--   Thu Dec 17, 7 pm  "Cabin weekend tomorrow!"
--   Fri Dec 18, 9 am  "Today's the day" (with a snow warning if snow is forecast)
--   Sun Dec 20, 6 pm  "Time to settle up" (only people who owe or are owed money)
do $$ begin
  create extension if not exists pg_cron with schema pg_catalog;
exception when others then
  raise notice 'Could not switch on scheduled reminders (pg_cron): %', sqlerrm;
end $$;

do $$
declare u text := 'https://ndvfqzcmpkmutfkbvzie.supabase.co/functions/v1/notify';
begin
  perform cron.unschedule(jobname) from cron.job where jobname like 'cabin-%';
  perform cron.schedule('cabin-pack',   '0 0 17 12 *',  format($f$select net.http_post(url := %L, body := '{"reminder":"pack"}'::jsonb, headers := '{"Content-Type":"application/json"}'::jsonb)$f$, u));
  perform cron.schedule('cabin-eve',    '0 0 18 12 *',  format($f$select net.http_post(url := %L, body := '{"reminder":"eve"}'::jsonb, headers := '{"Content-Type":"application/json"}'::jsonb)$f$, u));
  perform cron.schedule('cabin-go',     '0 14 18 12 *', format($f$select net.http_post(url := %L, body := '{"reminder":"go"}'::jsonb, headers := '{"Content-Type":"application/json"}'::jsonb)$f$, u));
  perform cron.schedule('cabin-settle', '0 23 20 12 *', format($f$select net.http_post(url := %L, body := '{"reminder":"settle"}'::jsonb, headers := '{"Content-Type":"application/json"}'::jsonb)$f$, u));
exception when others then
  raise notice 'Reminders were not scheduled: %', sqlerrm;
end $$;

-- Quick check: the result should say  reminders_scheduled = 4  and  notifications_ready = true
create or replace function pg_temp.cabin_jobs() returns int language plpgsql as $$
begin
  if to_regclass('cron.job') is null then return 0; end if;
  return (select count(*) from cron.job where jobname like 'cabin-%');
end $$;
select pg_temp.cabin_jobs() as reminders_scheduled,
       (to_regclass('public.push_subs') is not null and exists(select 1 from pg_extension where extname = 'pg_net')) as notifications_ready;

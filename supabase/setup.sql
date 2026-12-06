-- =====================================================================
-- The Cabin Club: Supabase setup (open-link version)
-- Friends just open the link and pick who they are. No logins, no emails.
-- Each phone gets a silent anonymous sign-in; a critter is locked to it.
-- Nihith's critter and the Settings link are protected by a password
-- that is checked here on the server (it starts as password123!).
--
-- BEFORE running: Supabase > Authentication > Sign In / Providers >
--   turn ON "Allow anonymous sign-ins" and Save.
-- Then paste ALL of this into SQL Editor > New query and click Run.
-- Safe to run again: it never duplicates or wipes anything.
-- =====================================================================

-- the shared cabin notebook (one row per note, item, vote...)
create table if not exists public.docs(
  path       text primary key,
  coll       text not null,
  data       jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid()
);
create index if not exists docs_coll_idx on public.docs(coll);
alter table public.docs replica identity full;
-- one critter per person: the same critter can't be picked twice
create unique index if not exists docs_one_critter on public.docs ((data->>'char')) where coll = 'crew';

-- Nihith (admin): phones that entered the password
create table if not exists public.admins(uid uuid primary key, added_at timestamptz not null default now());
create table if not exists public.admin_secret(id int primary key default 1 check (id = 1), pw_hash text not null);
alter table public.admins enable row level security;        -- no policies: never readable through the API
alter table public.admin_secret enable row level security;  -- no policies: never readable through the API
insert into public.admin_secret(id, pw_hash) values (1, encode(sha256(convert_to('password123!', 'UTF8')), 'hex'))
on conflict (id) do nothing;   -- keeps your password if you've changed it

create or replace function public.is_member() returns boolean
language sql stable security definer set search_path = public as $$ select auth.uid() is not null $$;
create or replace function public.is_owner() returns boolean
language sql stable security definer set search_path = public as $$ select exists(select 1 from public.admins where uid = auth.uid()) $$;
create or replace function public.my_role() returns text
language sql stable security definer set search_path = public as $$
  select case when public.is_owner() then 'owner' when auth.uid() is not null then 'member' else null end $$;

create or replace function public.become_admin(pw text) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return false; end if;
  if encode(sha256(convert_to(pw, 'UTF8')), 'hex') = (select pw_hash from public.admin_secret where id = 1) then
    insert into public.admins(uid) values (auth.uid()) on conflict do nothing;
    return true;
  end if;
  return false;
end $$;
create or replace function public.set_admin_password(new_pw text) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_owner() or length(new_pw) < 6 then return false; end if;
  update public.admin_secret set pw_hash = encode(sha256(convert_to(new_pw, 'UTF8')), 'hex') where id = 1;
  return true;
end $$;

create or replace function public.leave_admin() returns boolean
language plpgsql security definer set search_path = public as $$
begin
  delete from public.admins where uid = auth.uid();
  return true;
end $$;

-- move your critter to another phone with a one-time link (made from your own field guide)
create or replace function public.move_critter(p_char text, p_token text) returns boolean
language plpgsql security definer set search_path = public as $$
declare old_path text;
begin
  if auth.uid() is null or coalesce(p_token, '') = '' then return false; end if;
  if exists(select 1 from public.docs where path = 'crew/' || auth.uid()::text) then return false; end if;
  select path into old_path from public.docs
   where coll = 'crew' and data->>'char' = p_char and data->>'moveToken' = p_token;
  if old_path is null then return false; end if;
  update public.docs set path = 'crew/' || auth.uid()::text, data = data - 'moveToken', updated_at = now()
   where path = old_path;
  return true;
end $$;

alter table public.docs enable row level security;
drop policy if exists docs_read  on public.docs;
drop policy if exists docs_write on public.docs;
drop policy if exists docs_edit  on public.docs;
drop policy if exists docs_del   on public.docs;
create policy docs_read on public.docs for select using (public.is_member());
create policy docs_write on public.docs for insert with check (
  public.is_member()
  and (coll <> 'crew'  or public.is_owner() or (path = 'crew/' || auth.uid()::text and data->>'char' <> 'nihith'))
  and (coll <> 'admin' or public.is_owner()));
create policy docs_edit on public.docs for update using (
  public.is_member() and (coll <> 'crew' or path = 'crew/' || auth.uid()::text or public.is_owner()) and (coll <> 'admin' or public.is_owner()))
  with check (
  public.is_member() and (coll <> 'crew' or path = 'crew/' || auth.uid()::text or public.is_owner()) and (coll <> 'admin' or public.is_owner()));
create policy docs_del on public.docs for delete using (
  public.is_member() and (coll <> 'crew' or public.is_owner()) and (coll <> 'admin' or public.is_owner()));

-- nobody but Nihith can swap their critter after picking it
create or replace function public.lock_critter() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if old.coll = 'crew' and (new.data->>'char') is distinct from (old.data->>'char') and not public.is_owner() then
    raise exception 'critters are locked once picked';
  end if;
  return new;
end $$;
drop trigger if exists docs_lock_critter on public.docs;
create trigger docs_lock_critter before update on public.docs for each row execute function public.lock_critter();

-- deep-merge helper so two people voting at once never overwrite each other
create or replace function public.jsonb_deep_merge(a jsonb, b jsonb) returns jsonb
language plpgsql immutable as $$
declare k text; v jsonb; r jsonb := coalesce(a, '{}'::jsonb);
begin
  if b is null then return r; end if;
  for k, v in select * from jsonb_each(b) loop
    if jsonb_typeof(v) = 'object' and jsonb_typeof(r->k) = 'object' then
      r := jsonb_set(r, array[k], public.jsonb_deep_merge(r->k, v));
    else
      r := r || jsonb_build_object(k, v);
    end if;
  end loop;
  return r;
end $$;
create or replace function public.merge_doc(p_path text, p_patch jsonb) returns void
language plpgsql security invoker set search_path = public as $$
begin
  update public.docs set data = public.jsonb_deep_merge(data, p_patch), updated_at = now(), updated_by = auth.uid() where path = p_path;
  if not found then raise exception 'missing document %', p_path using errcode = 'P0002'; end if;
end $$;

grant execute on function public.become_admin(text), public.set_admin_password(text), public.leave_admin(), public.move_critter(text, text),
  public.my_role(), public.merge_doc(text, jsonb) to authenticated;

-- live updates
do $$ begin alter publication supabase_realtime add table public.docs; exception when duplicate_object then null; end $$;

-- private photo storage (only people with the link who opened the cabin)
insert into storage.buckets (id, name, public) values ('photos', 'photos', false) on conflict (id) do nothing;
drop policy if exists cabin_photos_read on storage.objects;
drop policy if exists cabin_photos_add  on storage.objects;
drop policy if exists cabin_photos_del  on storage.objects;
create policy cabin_photos_read on storage.objects for select using (bucket_id = 'photos' and public.is_member());
create policy cabin_photos_add  on storage.objects for insert with check (bucket_id = 'photos' and public.is_member());
create policy cabin_photos_del  on storage.objects for delete using (bucket_id = 'photos' and public.is_member());

-- starter content (cars, groceries, itinerary, meals, songs, games, packing)
insert into public.docs(path,coll,data) values
('cars/c1','cars',$j${"name": "The Woodland Express", "capacity": 5, "start": "Hamilton (near McMaster)", "color": "#B67555", "enabled": true, "driver": "", "pickup": "", "depart": "", "arrive": "", "luggage": "", "groceries": "", "navlink": ""}$j$::jsonb),
('cars/c2','cars',$j${"name": "The Snack Mobile", "capacity": 5, "start": "Mississauga (near Square One)", "color": "#527766", "enabled": true, "driver": "", "pickup": "", "depart": "", "arrive": "", "luggage": "", "groceries": "", "navlink": ""}$j$::jsonb),
('cars/c3','cars',$j${"name": "The Backup Buggy", "capacity": 5, "start": "Oakville (near Kaniv St)", "color": "#A9C7CE", "enabled": false, "driver": "", "pickup": "", "depart": "", "arrive": "", "luggage": "", "groceries": "", "navlink": ""}$j$::jsonb),
('groceries/s003','groceries',$j${"name": "Thinly sliced beef", "cat": "Saturday hot pot", "qty": "1–1.4", "unit": "kg", "tag": "", "where": "", "price": null, "buyer": "", "note": "", "link": "", "done": false, "by": null, "ts": 1796528074965}$j$::jsonb),
('groceries/s004','groceries',$j${"name": "Sliced lamb (or another protein)", "cat": "Saturday hot pot", "qty": "500–700", "unit": "g", "tag": "", "where": "", "price": null, "buyer": "", "note": "", "link": "", "done": false, "by": null, "ts": 1796528074966}$j$::jsonb),
('groceries/s005','groceries',$j${"name": "Fish balls & assorted hot-pot balls", "cat": "Saturday hot pot", "qty": "", "unit": "", "tag": "", "where": "", "price": null, "buyer": "", "note": "", "link": "", "done": false, "by": null, "ts": 1796528074967}$j$::jsonb),
('groceries/s006','groceries',$j${"name": "Shrimp, if desired", "cat": "Saturday hot pot", "qty": "", "unit": "", "tag": "shellfish", "where": "", "price": null, "buyer": "", "note": "", "link": "", "done": false, "by": null, "ts": 1796528074968}$j$::jsonb),
('groceries/s007','groceries',$j${"name": "Tofu", "cat": "Saturday hot pot", "qty": "", "unit": "", "tag": "", "where": "", "price": null, "buyer": "", "note": "", "link": "", "done": false, "by": null, "ts": 1796528074969}$j$::jsonb),
('groceries/s008','groceries',$j${"name": "Frozen dumplings", "cat": "Saturday hot pot", "qty": "", "unit": "", "tag": "", "where": "", "price": null, "buyer": "", "note": "", "link": "", "done": false, "by": null, "ts": 1796528074970}$j$::jsonb),
('groceries/s009','groceries',$j${"name": "Napa cabbage", "cat": "Saturday hot pot", "qty": "", "unit": "", "tag": "", "where": "", "price": null, "buyer": "", "note": "", "link": "", "done": false, "by": null, "ts": 1796528074971}$j$::jsonb),
('groceries/s010','groceries',$j${"name": "Bok choy", "cat": "Saturday hot pot", "qty": "", "unit": "", "tag": "", "where": "", "price": null, "buyer": "", "note": "", "link": "", "done": false, "by": null, "ts": 1796528074972}$j$::jsonb),
('groceries/s011','groceries',$j${"name": "Enoki mushrooms", "cat": "Saturday hot pot", "qty": "", "unit": "", "tag": "", "where": "", "price": null, "buyer": "", "note": "", "link": "", "done": false, "by": null, "ts": 1796528074973}$j$::jsonb),
('groceries/s012','groceries',$j${"name": "Shiitake or oyster mushrooms", "cat": "Saturday hot pot", "qty": "", "unit": "", "tag": "", "where": "", "price": null, "buyer": "", "note": "", "link": "", "done": false, "by": null, "ts": 1796528074974}$j$::jsonb),
('groceries/s013','groceries',$j${"name": "Green onions", "cat": "Saturday hot pot", "qty": "", "unit": "", "tag": "", "where": "", "price": null, "buyer": "", "note": "", "link": "", "done": false, "by": null, "ts": 1796528074975}$j$::jsonb),
('groceries/s014','groceries',$j${"name": "Garlic", "cat": "Saturday hot pot", "qty": "", "unit": "", "tag": "", "where": "", "price": null, "buyer": "", "note": "", "link": "", "done": false, "by": null, "ts": 1796528074976}$j$::jsonb),
('groceries/s015','groceries',$j${"name": "Corn", "cat": "Saturday hot pot", "qty": "", "unit": "", "tag": "", "where": "", "price": null, "buyer": "", "note": "", "link": "", "done": false, "by": null, "ts": 1796528074977}$j$::jsonb),
('groceries/s016','groceries',$j${"name": "Other veggies the group suggests", "cat": "Saturday hot pot", "qty": "", "unit": "", "tag": "", "where": "", "price": null, "buyer": "", "note": "", "link": "", "done": false, "by": null, "ts": 1796528074978}$j$::jsonb),
('groceries/s017','groceries',$j${"name": "Udon", "cat": "Saturday hot pot", "qty": "", "unit": "", "tag": "", "where": "", "price": null, "buyer": "", "note": "", "link": "", "done": false, "by": null, "ts": 1796528074979}$j$::jsonb),
('groceries/s018','groceries',$j${"name": "Glass noodles", "cat": "Saturday hot pot", "qty": "", "unit": "", "tag": "", "where": "", "price": null, "buyer": "", "note": "", "link": "", "done": false, "by": null, "ts": 1796528074980}$j$::jsonb),
('groceries/s019','groceries',$j${"name": "Instant ramen noodles", "cat": "Saturday hot pot", "qty": "", "unit": "", "tag": "", "where": "", "price": null, "buyer": "", "note": "", "link": "", "done": false, "by": null, "ts": 1796528074981}$j$::jsonb),
('groceries/s020','groceries',$j${"name": "Rice, if desired", "cat": "Saturday hot pot", "qty": "", "unit": "", "tag": "", "where": "", "price": null, "buyer": "", "note": "", "link": "", "done": false, "by": null, "ts": 1796528074982}$j$::jsonb),
('groceries/s021','groceries',$j${"name": "Mild mushroom or chicken broth base", "cat": "Saturday hot pot", "qty": "", "unit": "", "tag": "", "where": "", "price": null, "buyer": "", "note": "", "link": "", "done": false, "by": null, "ts": 1796528074983}$j$::jsonb),
('groceries/s022','groceries',$j${"name": "Spicy broth base", "cat": "Saturday hot pot", "qty": "", "unit": "", "tag": "", "where": "", "price": null, "buyer": "", "note": "", "link": "", "done": false, "by": null, "ts": 1796528074984}$j$::jsonb),
('groceries/s023','groceries',$j${"name": "Soy sauce", "cat": "Sauces and seasonings", "qty": "", "unit": "", "tag": "", "where": "", "price": null, "buyer": "", "note": "", "link": "", "done": false, "by": null, "ts": 1796528074985}$j$::jsonb),
('groceries/s024','groceries',$j${"name": "Sesame oil", "cat": "Sauces and seasonings", "qty": "", "unit": "", "tag": "sesame", "where": "", "price": null, "buyer": "", "note": "", "link": "", "done": false, "by": null, "ts": 1796528074986}$j$::jsonb),
('groceries/s025','groceries',$j${"name": "Chili oil", "cat": "Sauces and seasonings", "qty": "", "unit": "", "tag": "", "where": "", "price": null, "buyer": "", "note": "", "link": "", "done": false, "by": null, "ts": 1796528074987}$j$::jsonb),
('groceries/s026','groceries',$j${"name": "Sesame paste", "cat": "Sauces and seasonings", "qty": "", "unit": "", "tag": "sesame", "where": "", "price": null, "buyer": "", "note": "", "link": "", "done": false, "by": null, "ts": 1796528074988}$j$::jsonb),
('groceries/s027','groceries',$j${"name": "Other dipping sauces", "cat": "Sauces and seasonings", "qty": "", "unit": "", "tag": "", "where": "", "price": null, "buyer": "", "note": "", "link": "", "done": false, "by": null, "ts": 1796528074989}$j$::jsonb),
('groceries/s028','groceries',$j${"name": "Coffee & tea", "cat": "Saturday breakfast", "qty": "", "unit": "", "tag": "", "where": "", "price": null, "buyer": "", "note": "", "link": "", "done": false, "by": null, "ts": 1796528074990}$j$::jsonb),
('groceries/s029','groceries',$j${"name": "Marshmallows & s'mores stuff", "cat": "Bonfire supplies", "qty": "", "unit": "", "tag": "", "where": "", "price": null, "buyer": "", "note": "", "link": "", "done": false, "by": null, "ts": 1796528074991}$j$::jsonb),
('groceries/s030','groceries',$j${"name": "Paper towels & garbage bags", "cat": "Household supplies", "qty": "", "unit": "", "tag": "", "where": "", "price": null, "buyer": "", "note": "", "link": "", "done": false, "by": null, "ts": 1796528074992}$j$::jsonb),
('itin/d1_00','itin',$j${"day": 1, "text": "Pack luggage and supplies", "time": "", "order": 10, "who": "", "link": "", "note": "", "alt": "", "done": false, "by": null, "ts": 1796528074993}$j$::jsonb),
('itin/d1_01','itin',$j${"day": 1, "text": "Pick up passengers", "time": "", "order": 20, "who": "", "link": "", "note": "", "alt": "", "done": false, "by": null, "ts": 1796528074994}$j$::jsonb),
('itin/d1_02','itin',$j${"day": 1, "text": "Travel to Berkeley", "time": "", "order": 30, "who": "", "link": "", "note": "", "alt": "", "done": false, "by": null, "ts": 1796528074995}$j$::jsonb),
('itin/d1_03','itin',$j${"day": 1, "text": "Check in after the confirmed check-in time", "time": "", "order": 40, "who": "", "link": "", "note": "", "alt": "", "done": false, "by": null, "ts": 1796528074996}$j$::jsonb),
('itin/d1_04','itin',$j${"day": 1, "text": "Choose sleeping arrangements", "time": "", "order": 50, "who": "", "link": "", "note": "", "alt": "", "done": false, "by": null, "ts": 1796528074997}$j$::jsonb),
('itin/d1_05','itin',$j${"day": 1, "text": "Unpack groceries", "time": "", "order": 60, "who": "", "link": "", "note": "", "alt": "", "done": false, "by": null, "ts": 1796528074998}$j$::jsonb),
('itin/d1_06','itin',$j${"day": 1, "text": "Casual potluck dinner", "time": "", "order": 70, "who": "", "link": "", "note": "", "alt": "", "done": false, "by": null, "ts": 1796528074999}$j$::jsonb),
('itin/d1_07','itin',$j${"day": 1, "text": "Play games", "time": "", "order": 80, "who": "", "link": "", "note": "", "alt": "", "done": false, "by": null, "ts": 1796528075000}$j$::jsonb),
('itin/d1_08','itin',$j${"day": 1, "text": "Listen to music", "time": "", "order": 90, "who": "", "link": "", "note": "", "alt": "", "done": false, "by": null, "ts": 1796528075001}$j$::jsonb),
('itin/d1_09','itin',$j${"day": 1, "text": "Relax by the fireplace", "time": "", "order": 100, "who": "", "link": "", "note": "", "alt": "", "done": false, "by": null, "ts": 1796528075002}$j$::jsonb),
('itin/d2_00','itin',$j${"day": 2, "text": "Breakfast together", "time": "", "order": 10, "who": "", "link": "", "note": "", "alt": "", "done": false, "by": null, "ts": 1796528075003}$j$::jsonb),
('itin/d2_01','itin',$j${"day": 2, "text": "Make coffee and tea", "time": "", "order": 20, "who": "", "link": "", "note": "", "alt": "", "done": false, "by": null, "ts": 1796528075004}$j$::jsonb),
('itin/d2_02','itin',$j${"day": 2, "text": "Explore the chalet property", "time": "", "order": 30, "who": "", "link": "", "note": "", "alt": "", "done": false, "by": null, "ts": 1796528075005}$j$::jsonb),
('itin/d2_03','itin',$j${"day": 2, "text": "Board games or video games", "time": "", "order": 40, "who": "", "link": "", "note": "", "alt": "", "done": false, "by": null, "ts": 1796528075006}$j$::jsonb),
('itin/d2_04','itin',$j${"day": 2, "text": "Free time and relaxation", "time": "", "order": 50, "who": "", "link": "", "note": "", "alt": "", "done": false, "by": null, "ts": 1796528075007}$j$::jsonb),
('itin/d2_05','itin',$j${"day": 2, "text": "Lunch together", "time": "", "order": 60, "who": "", "link": "", "note": "", "alt": "", "done": false, "by": null, "ts": 1796528075008}$j$::jsonb),
('itin/d2_06','itin',$j${"day": 2, "text": "Optional short outdoor activity", "time": "", "order": 70, "who": "", "link": "", "note": "", "alt": "", "done": false, "by": null, "ts": 1796528075009}$j$::jsonb),
('itin/d2_07','itin',$j${"day": 2, "text": "Prepare hot-pot ingredients", "time": "", "order": 80, "who": "", "link": "", "note": "", "alt": "", "done": false, "by": null, "ts": 1796528075010}$j$::jsonb),
('itin/d2_08','itin',$j${"day": 2, "text": "Hot-pot dinner", "time": "", "order": 90, "who": "", "link": "", "note": "", "alt": "", "done": false, "by": null, "ts": 1796528075011}$j$::jsonb),
('itin/d2_09','itin',$j${"day": 2, "text": "Bonfire after dinner (if the host and weather allow)", "time": "", "order": 100, "who": "", "link": "", "note": "", "alt": "", "done": false, "by": null, "ts": 1796528075012}$j$::jsonb),
('itin/d2_10','itin',$j${"day": 2, "text": "Toast marshmallows or make s'mores", "time": "", "order": 110, "who": "", "link": "", "note": "", "alt": "", "done": false, "by": null, "ts": 1796528075013}$j$::jsonb),
('itin/d2_11','itin',$j${"day": 2, "text": "Late-night games, music and conversations", "time": "", "order": 120, "who": "", "link": "", "note": "", "alt": "", "done": false, "by": null, "ts": 1796528075014}$j$::jsonb),
('itin/d3_00','itin',$j${"day": 3, "text": "Breakfast", "time": "", "order": 10, "who": "", "link": "", "note": "", "alt": "", "done": false, "by": null, "ts": 1796528075015}$j$::jsonb),
('itin/d3_01','itin',$j${"day": 3, "text": "Pack luggage", "time": "", "order": 20, "who": "", "link": "", "note": "", "alt": "", "done": false, "by": null, "ts": 1796528075016}$j$::jsonb),
('itin/d3_02','itin',$j${"day": 3, "text": "Clean the cabin", "time": "", "order": 30, "who": "", "link": "", "note": "", "alt": "", "done": false, "by": null, "ts": 1796528075017}$j$::jsonb),
('itin/d3_03','itin',$j${"day": 3, "text": "Check all bedrooms", "time": "", "order": 40, "who": "", "link": "", "note": "", "alt": "", "done": false, "by": null, "ts": 1796528075018}$j$::jsonb),
('itin/d3_04','itin',$j${"day": 3, "text": "Check kitchen and fridge", "time": "", "order": 50, "who": "", "link": "", "note": "", "alt": "", "done": false, "by": null, "ts": 1796528075019}$j$::jsonb),
('itin/d3_05','itin',$j${"day": 3, "text": "Take out garbage as the host instructs", "time": "", "order": 60, "who": "", "link": "", "note": "", "alt": "", "done": false, "by": null, "ts": 1796528075020}$j$::jsonb),
('itin/d3_06','itin',$j${"day": 3, "text": "Check out by the confirmed checkout time", "time": "", "order": 70, "who": "", "link": "", "note": "", "alt": "", "done": false, "by": null, "ts": 1796528075021}$j$::jsonb),
('itin/d3_07','itin',$j${"day": 3, "text": "Drive to Blue Mountain Village", "time": "", "order": 80, "who": "", "link": "", "note": "", "alt": "", "done": false, "by": null, "ts": 1796528075022}$j$::jsonb),
('itin/d3_08','itin',$j${"day": 3, "text": "Explore the village", "time": "", "order": 90, "who": "", "link": "", "note": "", "alt": "", "done": false, "by": null, "ts": 1796528075023}$j$::jsonb),
('itin/d3_09','itin',$j${"day": 3, "text": "Enjoy the Christmas decorations and seasonal fun", "time": "", "order": 100, "who": "", "link": "", "note": "", "alt": "", "done": false, "by": null, "ts": 1796528075024}$j$::jsonb),
('itin/d3_10','itin',$j${"day": 3, "text": "Take group photos", "time": "", "order": 110, "who": "", "link": "", "note": "", "alt": "", "done": false, "by": null, "ts": 1796528075025}$j$::jsonb),
('itin/d3_11','itin',$j${"day": 3, "text": "Meal at a restaurant together", "time": "", "order": 120, "who": "", "link": "", "note": "", "alt": "", "done": false, "by": null, "ts": 1796528075026}$j$::jsonb),
('itin/d3_12','itin',$j${"day": 3, "text": "Drive home", "time": "", "order": 130, "who": "", "link": "", "note": "", "alt": "", "done": false, "by": null, "ts": 1796528075027}$j$::jsonb),
('meals/satbf_0','meals',$j${"meal": "satbf", "text": "Pancakes or waffles", "votes": {}, "final": false, "by": null, "ts": 1796528075028}$j$::jsonb),
('meals/satbf_1','meals',$j${"meal": "satbf", "text": "Scrambled eggs", "votes": {}, "final": false, "by": null, "ts": 1796528075029}$j$::jsonb),
('meals/satbf_2','meals',$j${"meal": "satbf", "text": "Breakfast potatoes", "votes": {}, "final": false, "by": null, "ts": 1796528075030}$j$::jsonb),
('meals/satbf_3','meals',$j${"meal": "satbf", "text": "Croissants", "votes": {}, "final": false, "by": null, "ts": 1796528075031}$j$::jsonb),
('meals/satbf_4','meals',$j${"meal": "satbf", "text": "Breakfast sandwiches", "votes": {}, "final": false, "by": null, "ts": 1796528075032}$j$::jsonb),
('meals/satbf_5','meals',$j${"meal": "satbf", "text": "Fruit", "votes": {}, "final": false, "by": null, "ts": 1796528075033}$j$::jsonb),
('meals/satbf_6','meals',$j${"meal": "satbf", "text": "Yogurt", "votes": {}, "final": false, "by": null, "ts": 1796528075034}$j$::jsonb),
('meals/satbf_7','meals',$j${"meal": "satbf", "text": "Coffee and tea", "votes": {}, "final": false, "by": null, "ts": 1796528075035}$j$::jsonb),
('meals/satlunch_0','meals',$j${"meal": "satlunch", "text": "Sandwiches", "votes": {}, "final": false, "by": null, "ts": 1796528075036}$j$::jsonb),
('meals/satlunch_1','meals',$j${"meal": "satlunch", "text": "Grilled cheese and tomato soup", "votes": {}, "final": false, "by": null, "ts": 1796528075037}$j$::jsonb),
('meals/satlunch_2','meals',$j${"meal": "satlunch", "text": "Leftover potluck food", "votes": {}, "final": false, "by": null, "ts": 1796528075038}$j$::jsonb),
('meals/satlunch_3','meals',$j${"meal": "satlunch", "text": "Instant ramen", "votes": {}, "final": false, "by": null, "ts": 1796528075039}$j$::jsonb),
('meals/satlunch_4','meals',$j${"meal": "satlunch", "text": "Wraps", "votes": {}, "final": false, "by": null, "ts": 1796528075040}$j$::jsonb),
('meals/satlunch_5','meals',$j${"meal": "satlunch", "text": "Costco ready-made food", "votes": {}, "final": false, "by": null, "ts": 1796528075041}$j$::jsonb),
('meals/sunbf_0','meals',$j${"meal": "sunbf", "text": "Bagels and cream cheese", "votes": {}, "final": false, "by": null, "ts": 1796528075042}$j$::jsonb),
('meals/sunbf_1','meals',$j${"meal": "sunbf", "text": "Croissants", "votes": {}, "final": false, "by": null, "ts": 1796528075043}$j$::jsonb),
('meals/sunbf_2','meals',$j${"meal": "sunbf", "text": "Eggs and toast", "votes": {}, "final": false, "by": null, "ts": 1796528075044}$j$::jsonb),
('meals/sunbf_3','meals',$j${"meal": "sunbf", "text": "Fruit and yogurt", "votes": {}, "final": false, "by": null, "ts": 1796528075045}$j$::jsonb),
('meals/sunbf_4','meals',$j${"meal": "sunbf", "text": "Leftover breakfast ingredients", "votes": {}, "final": false, "by": null, "ts": 1796528075046}$j$::jsonb),
('meals/sunbf_5','meals',$j${"meal": "sunbf", "text": "Coffee and tea", "votes": {}, "final": false, "by": null, "ts": 1796528075047}$j$::jsonb),
('songs/s00','songs',$j${"title": "Home", "artist": "Edward Sharpe & The Magnetic Zeros", "mood": "Road Trip", "link": "", "votes": {}, "by": null, "ts": 1796528075048}$j$::jsonb),
('songs/s01','songs',$j${"title": "Mountain Sound", "artist": "Of Monsters and Men", "mood": "Road Trip", "link": "", "votes": {}, "by": null, "ts": 1796528075049}$j$::jsonb),
('songs/s02','songs',$j${"title": "Sweet Disposition", "artist": "The Temper Trap", "mood": "Road Trip", "link": "", "votes": {}, "by": null, "ts": 1796528075050}$j$::jsonb),
('songs/s03','songs',$j${"title": "Riptide", "artist": "Vance Joy", "mood": "Road Trip", "link": "", "votes": {}, "by": null, "ts": 1796528075051}$j$::jsonb),
('songs/s04','songs',$j${"title": "Ho Hey", "artist": "The Lumineers", "mood": "Bonfire", "link": "", "votes": {}, "by": null, "ts": 1796528075052}$j$::jsonb),
('songs/s05','songs',$j${"title": "Bloom", "artist": "The Paper Kites", "mood": "Cozy Cabin", "link": "", "votes": {}, "by": null, "ts": 1796528075053}$j$::jsonb),
('songs/s06','songs',$j${"title": "Banana Pancakes", "artist": "Jack Johnson", "mood": "Sunday Morning", "link": "", "votes": {}, "by": null, "ts": 1796528075054}$j$::jsonb),
('songs/s07','songs',$j${"title": "Better Together", "artist": "Jack Johnson", "mood": "Sunday Morning", "link": "", "votes": {}, "by": null, "ts": 1796528075055}$j$::jsonb),
('songs/s08','songs',$j${"title": "Snowman", "artist": "Sia", "mood": "Cozy Cabin", "link": "", "votes": {}, "by": null, "ts": 1796528075056}$j$::jsonb),
('songs/s09','songs',$j${"title": "Christmas Lights", "artist": "Coldplay", "mood": "Cozy Cabin", "link": "", "votes": {}, "by": null, "ts": 1796528075057}$j$::jsonb),
('songs/s10','songs',$j${"title": "Last Christmas", "artist": "Wham!", "mood": "Hot Pot Dinner", "link": "", "votes": {}, "by": null, "ts": 1796528075058}$j$::jsonb),
('songs/s11','songs',$j${"title": "Dreams", "artist": "Fleetwood Mac", "mood": "Late-Night Nostalgia", "link": "", "votes": {}, "by": null, "ts": 1796528075059}$j$::jsonb),
('songs/s12','songs',$j${"title": "Mr. Brightside", "artist": "The Killers", "mood": "Late-Night Nostalgia", "link": "", "votes": {}, "by": null, "ts": 1796528075060}$j$::jsonb),
('games/g00','games',$j${"name": "Codenames", "kind": "board", "players": "2–8+", "dur": "15 min", "equip": "Box game", "note": "Two teams: great for 7.", "bringer": "", "interested": {}, "avail": false, "by": null, "ts": 1796528075061}$j$::jsonb),
('games/g01','games',$j${"name": "Just One", "kind": "board", "players": "3–7", "dur": "20 min", "equip": "Box game", "note": "Co-op word guessing; fits all 7.", "bringer": "", "interested": {}, "avail": false, "by": null, "ts": 1796528075062}$j$::jsonb),
('games/g02','games',$j${"name": "Wavelength", "kind": "board", "players": "2–12", "dur": "30–45 min", "equip": "Box game", "note": "", "bringer": "", "interested": {}, "avail": false, "by": null, "ts": 1796528075063}$j$::jsonb),
('games/g03','games',$j${"name": "Telestrations", "kind": "board", "players": "4–8", "dur": "30 min", "equip": "Box game", "note": "", "bringer": "", "interested": {}, "avail": false, "by": null, "ts": 1796528075064}$j$::jsonb),
('games/g04','games',$j${"name": "One Night Ultimate Werewolf", "kind": "board", "players": "3–10", "dur": "10 min", "equip": "Box game + free narrator app", "note": "", "bringer": "", "interested": {}, "avail": false, "by": null, "ts": 1796528075065}$j$::jsonb),
('games/g05','games',$j${"name": "The Resistance", "kind": "board", "players": "5–10", "dur": "30 min", "equip": "Box game", "note": "", "bringer": "", "interested": {}, "avail": false, "by": null, "ts": 1796528075066}$j$::jsonb),
('games/g06','games',$j${"name": "Exploding Kittens", "kind": "board", "players": "Party Pack: 2–10", "dur": "15 min", "equip": "Cards", "note": "The base game is 2–5; bring the Party Pack for 7.", "bringer": "", "interested": {}, "avail": false, "by": null, "ts": 1796528075067}$j$::jsonb),
('games/g07','games',$j${"name": "UNO", "kind": "board", "players": "2–10", "dur": "30 min", "equip": "Cards", "note": "", "bringer": "", "interested": {}, "avail": false, "by": null, "ts": 1796528075068}$j$::jsonb),
('games/g08','games',$j${"name": "Mafia", "kind": "board", "players": "6+", "dur": "30+ min", "equip": "Cards or paper slips", "note": "One narrator, no box needed.", "bringer": "", "interested": {}, "avail": false, "by": null, "ts": 1796528075069}$j$::jsonb),
('games/g09','games',$j${"name": "Charades", "kind": "board", "players": "Any, in teams", "dur": "Flexible", "equip": "Nothing", "note": "", "bringer": "", "interested": {}, "avail": false, "by": null, "ts": 1796528075070}$j$::jsonb),
('games/g10','games',$j${"name": "Pictionary", "kind": "board", "players": "3+, in teams", "dur": "45 min", "equip": "Paper & pens, or the box game", "note": "", "bringer": "", "interested": {}, "avail": false, "by": null, "ts": 1796528075071}$j$::jsonb),
('games/g11','games',$j${"name": "Fishbowl", "kind": "board", "players": "4+, in teams", "dur": "45 min", "equip": "Paper slips + a bowl", "note": "", "bringer": "", "interested": {}, "avail": false, "by": null, "ts": 1796528075072}$j$::jsonb),
('games/g12','games',$j${"name": "Trivia", "kind": "board", "players": "Any, in teams", "dur": "Flexible", "equip": "Phone or a card deck", "note": "", "bringer": "", "interested": {}, "avail": false, "by": null, "ts": 1796528075073}$j$::jsonb),
('games/g13','games',$j${"name": "Heads Up!", "kind": "board", "players": "2+", "dur": "Flexible", "equip": "Phone app", "note": "", "bringer": "", "interested": {}, "avail": false, "by": null, "ts": 1796528075074}$j$::jsonb),
('games/g14','games',$j${"name": "Mario Kart", "kind": "video", "players": "4 at once per console", "dur": "Flexible", "equip": "Switch + controllers", "note": "Rotate in, or run a 7-critter tournament.", "bringer": "", "interested": {}, "avail": false, "by": null, "ts": 1796528075075}$j$::jsonb),
('games/g15','games',$j${"name": "Super Smash Bros. Ultimate", "kind": "video", "players": "Up to 8 at once", "dur": "Flexible", "equip": "Switch + enough controllers", "note": "All 7 can play together with 7 controllers.", "bringer": "", "interested": {}, "avail": false, "by": null, "ts": 1796528075076}$j$::jsonb),
('games/g16','games',$j${"name": "Mario Party", "kind": "video", "players": "4 at once", "dur": "60+ min", "equip": "Switch + controllers", "note": "Rotate players between games.", "bringer": "", "interested": {}, "avail": false, "by": null, "ts": 1796528075077}$j$::jsonb),
('games/g17','games',$j${"name": "Jackbox Party Packs", "kind": "video", "players": "Most games 3–8, plus audience", "dur": "Flexible", "equip": "Console or laptop + everyone's phones", "note": "Everyone can join from their phone.", "bringer": "", "interested": {}, "avail": false, "by": null, "ts": 1796528075078}$j$::jsonb),
('games/g18','games',$j${"name": "Overcooked 2", "kind": "video", "players": "4 at once", "dur": "Flexible", "equip": "Console + controllers", "note": "Rotate chefs between levels.", "bringer": "", "interested": {}, "avail": false, "by": null, "ts": 1796528075079}$j$::jsonb),
('games/g19','games',$j${"name": "Boomerang Fu", "kind": "video", "players": "Up to 6 at once", "dur": "Flexible", "equip": "Console + controllers", "note": "One critter sits out each round.", "bringer": "", "interested": {}, "avail": false, "by": null, "ts": 1796528075080}$j$::jsonb),
('games/g20','games',$j${"name": "Ultimate Chicken Horse", "kind": "video", "players": "4 at once (local)", "dur": "Flexible", "equip": "Console or PC + controllers", "note": "Rotate in.", "bringer": "", "interested": {}, "avail": false, "by": null, "ts": 1796528075081}$j$::jsonb),
('games/g21','games',$j${"name": "Gang Beasts", "kind": "video", "players": "Local multiplayer", "dur": "Flexible", "equip": "Console or PC + controllers", "note": "Check your platform's local player limit.", "bringer": "", "interested": {}, "avail": false, "by": null, "ts": 1796528075082}$j$::jsonb),
('games/g22','games',$j${"name": "PICO PARK", "kind": "video", "players": "2–8 at once", "dur": "Flexible", "equip": "PC/console + controllers", "note": "Co-op chaos: all 7 can play.", "bringer": "", "interested": {}, "avail": false, "by": null, "ts": 1796528075083}$j$::jsonb),
('games/g23','games',$j${"name": "Keep Talking and Nobody Explodes", "kind": "video", "players": "2+", "dur": "30 min", "equip": "One screen + the printed manual", "note": "One defuser, everyone else reads the manual.", "bringer": "", "interested": {}, "avail": false, "by": null, "ts": 1796528075084}$j$::jsonb),
('packing/rana','packing',$j${"items": {"p00": {"text": "Warm winter coat", "done": false, "o": 0}, "p01": {"text": "Gloves", "done": false, "o": 1}, "p02": {"text": "Hat", "done": false, "o": 2}, "p03": {"text": "Winter boots", "done": false, "o": 3}, "p04": {"text": "Pajamas", "done": false, "o": 4}, "p05": {"text": "Change of clothes", "done": false, "o": 5}, "p06": {"text": "Toiletries", "done": false, "o": 6}, "p07": {"text": "Phone charger", "done": false, "o": 7}, "p08": {"text": "Personal medication", "done": false, "o": 8}, "p09": {"text": "Slippers", "done": false, "o": 9}, "p10": {"text": "Water bottle", "done": false, "o": 10}}}$j$::jsonb),
('packing/nihith','packing',$j${"items": {"p00": {"text": "Warm winter coat", "done": false, "o": 0}, "p01": {"text": "Gloves", "done": false, "o": 1}, "p02": {"text": "Hat", "done": false, "o": 2}, "p03": {"text": "Winter boots", "done": false, "o": 3}, "p04": {"text": "Pajamas", "done": false, "o": 4}, "p05": {"text": "Change of clothes", "done": false, "o": 5}, "p06": {"text": "Toiletries", "done": false, "o": 6}, "p07": {"text": "Phone charger", "done": false, "o": 7}, "p08": {"text": "Personal medication", "done": false, "o": 8}, "p09": {"text": "Slippers", "done": false, "o": 9}, "p10": {"text": "Water bottle", "done": false, "o": 10}}}$j$::jsonb),
('packing/abby','packing',$j${"items": {"p00": {"text": "Warm winter coat", "done": false, "o": 0}, "p01": {"text": "Gloves", "done": false, "o": 1}, "p02": {"text": "Hat", "done": false, "o": 2}, "p03": {"text": "Winter boots", "done": false, "o": 3}, "p04": {"text": "Pajamas", "done": false, "o": 4}, "p05": {"text": "Change of clothes", "done": false, "o": 5}, "p06": {"text": "Toiletries", "done": false, "o": 6}, "p07": {"text": "Phone charger", "done": false, "o": 7}, "p08": {"text": "Personal medication", "done": false, "o": 8}, "p09": {"text": "Slippers", "done": false, "o": 9}, "p10": {"text": "Water bottle", "done": false, "o": 10}}}$j$::jsonb),
('packing/aadi','packing',$j${"items": {"p00": {"text": "Warm winter coat", "done": false, "o": 0}, "p01": {"text": "Gloves", "done": false, "o": 1}, "p02": {"text": "Hat", "done": false, "o": 2}, "p03": {"text": "Winter boots", "done": false, "o": 3}, "p04": {"text": "Pajamas", "done": false, "o": 4}, "p05": {"text": "Change of clothes", "done": false, "o": 5}, "p06": {"text": "Toiletries", "done": false, "o": 6}, "p07": {"text": "Phone charger", "done": false, "o": 7}, "p08": {"text": "Personal medication", "done": false, "o": 8}, "p09": {"text": "Slippers", "done": false, "o": 9}, "p10": {"text": "Water bottle", "done": false, "o": 10}}}$j$::jsonb),
('packing/esther','packing',$j${"items": {"p00": {"text": "Warm winter coat", "done": false, "o": 0}, "p01": {"text": "Gloves", "done": false, "o": 1}, "p02": {"text": "Hat", "done": false, "o": 2}, "p03": {"text": "Winter boots", "done": false, "o": 3}, "p04": {"text": "Pajamas", "done": false, "o": 4}, "p05": {"text": "Change of clothes", "done": false, "o": 5}, "p06": {"text": "Toiletries", "done": false, "o": 6}, "p07": {"text": "Phone charger", "done": false, "o": 7}, "p08": {"text": "Personal medication", "done": false, "o": 8}, "p09": {"text": "Slippers", "done": false, "o": 9}, "p10": {"text": "Water bottle", "done": false, "o": 10}}}$j$::jsonb),
('packing/tom','packing',$j${"items": {"p00": {"text": "Warm winter coat", "done": false, "o": 0}, "p01": {"text": "Gloves", "done": false, "o": 1}, "p02": {"text": "Hat", "done": false, "o": 2}, "p03": {"text": "Winter boots", "done": false, "o": 3}, "p04": {"text": "Pajamas", "done": false, "o": 4}, "p05": {"text": "Change of clothes", "done": false, "o": 5}, "p06": {"text": "Toiletries", "done": false, "o": 6}, "p07": {"text": "Phone charger", "done": false, "o": 7}, "p08": {"text": "Personal medication", "done": false, "o": 8}, "p09": {"text": "Slippers", "done": false, "o": 9}, "p10": {"text": "Water bottle", "done": false, "o": 10}}}$j$::jsonb),
('packing/minh','packing',$j${"items": {"p00": {"text": "Warm winter coat", "done": false, "o": 0}, "p01": {"text": "Gloves", "done": false, "o": 1}, "p02": {"text": "Hat", "done": false, "o": 2}, "p03": {"text": "Winter boots", "done": false, "o": 3}, "p04": {"text": "Pajamas", "done": false, "o": 4}, "p05": {"text": "Change of clothes", "done": false, "o": 5}, "p06": {"text": "Toiletries", "done": false, "o": 6}, "p07": {"text": "Phone charger", "done": false, "o": 7}, "p08": {"text": "Personal medication", "done": false, "o": 8}, "p09": {"text": "Slippers", "done": false, "o": 9}, "p10": {"text": "Water bottle", "done": false, "o": 10}}}$j$::jsonb),
('gpack/g00','gpack',$j${"text": "Hot-pot cooker", "k": "", "done": false, "by": null, "ts": 1796528075085}$j$::jsonb),
('gpack/g01','gpack',$j${"text": "Extra cooker, if needed", "k": "", "done": false, "by": null, "ts": 1796528075086}$j$::jsonb),
('gpack/g02','gpack',$j${"text": "Cooler and ice packs", "k": "", "done": false, "by": null, "ts": 1796528075087}$j$::jsonb),
('gpack/g03','gpack',$j${"text": "Board games", "k": "", "done": false, "by": null, "ts": 1796528075088}$j$::jsonb),
('gpack/g04','gpack',$j${"text": "Game consoles", "k": "", "done": false, "by": null, "ts": 1796528075089}$j$::jsonb),
('gpack/g05','gpack',$j${"text": "Controllers", "k": "", "done": false, "by": null, "ts": 1796528075090}$j$::jsonb),
('gpack/g06','gpack',$j${"text": "HDMI cable", "k": "", "done": false, "by": null, "ts": 1796528075091}$j$::jsonb),
('gpack/g07','gpack',$j${"text": "Portable speaker", "k": "", "done": false, "by": null, "ts": 1796528075092}$j$::jsonb),
('gpack/g08','gpack',$j${"text": "Marshmallows", "k": "", "done": false, "by": null, "ts": 1796528075093}$j$::jsonb),
('gpack/g09','gpack',$j${"text": "Firewood, if permitted", "k": "", "done": false, "by": null, "ts": 1796528075094}$j$::jsonb),
('gpack/g10','gpack',$j${"text": "Flashlights", "k": "", "done": false, "by": null, "ts": 1796528075095}$j$::jsonb),
('gpack/g11','gpack',$j${"text": "First-aid kit", "k": "", "done": false, "by": null, "ts": 1796528075096}$j$::jsonb),
('gpack/g12','gpack',$j${"text": "Extra phone chargers", "k": "", "done": false, "by": null, "ts": 1796528075097}$j$::jsonb),
('config/hotpot','config',$j${"broths": {}, "wants": {}, "jobs": {}}$j$::jsonb),
('config/info','config',$j${"checkin": "", "checkout": "", "parking": "", "wifi": "", "rules": ""}$j$::jsonb),
('config/diet','config',$j${}$j$::jsonb),
('config/sleep','config',$j${"rooms": {}}$j$::jsonb),
('config/radio','config',$j${"dj": ""}$j$::jsonb)
on conflict (path) do nothing;

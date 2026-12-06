-- Lets Nihith log out on a device (run once in Supabase > SQL Editor).
create or replace function public.leave_admin() returns boolean
language plpgsql security definer set search_path = public as $$
begin
  delete from public.admins where uid = auth.uid();
  return true;
end $$;
grant execute on function public.leave_admin() to authenticated;

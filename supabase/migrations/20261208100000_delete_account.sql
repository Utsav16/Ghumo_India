-- Ghumo India: "Delete my account". Run once in the Supabase dashboard (SQL Editor, New query, paste, Run).
-- It deletes the signed-in traveller's account. Everything that belongs to it goes too (profile, trip, preferences,
-- saved places, AI usage), because each of those rows points at the account "on delete cascade".
-- security definer: it runs with the owner's rights, which may delete from auth.users; it only ever deletes the
-- caller's own account (auth.uid()), and search_path is empty so nothing can be swapped in.
create function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'sign in first' using errcode = '28000';
  end if;
  delete from auth.users where id = uid;
end $$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

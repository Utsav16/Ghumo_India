-- Ghumo India, stage 1b: the trip's own choices and budget, and a daily limit for the AI planner.
-- Run once in the Supabase dashboard (SQL Editor, New query, paste, Run), after 20261207120000_accounts.sql.

-- ---------------------------------------------------------------- the trip's choices
-- Stops now also carry the stay, the places to see and the places to eat, so they get more room.
-- (The trigger already checks each stop's id, destination and nights.)
alter table public.trips drop constraint if exists trips_stops_check;
alter table public.trips add constraint trips_stops_check
  check (jsonb_typeof(stops) = 'array' and jsonb_array_length(stops) <= 20 and pg_column_size(stops) <= 60000);

alter table public.trips add column if not exists budget integer check (budget > 0 and budget <= 10000000); -- rupees, whole trip
alter table public.trips add column if not exists travellers smallint check (travellers between 1 and 20);

-- ---------------------------------------------------------------- the AI planner's daily limit
-- Each signed-in traveller may ask the AI planner a few times a day, and everyone together a few hundred times,
-- which keeps it inside the AI provider's free quota. The counts live in a schema the website's API cannot read.
create table private.ai_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  day     date not null default current_date,
  count   integer not null default 0,
  primary key (user_id, day)
);

-- Called by the planner function, as the signed-in traveller: counts one request, or refuses with a clear reason.
-- security definer: it runs with the owner's rights, so it can write the private table; it only ever touches the
-- caller's own row (auth.uid()), and search_path is empty so nothing can be swapped in.
create function public.use_ai_quota() returns integer
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  mine integer;
  everyone integer;
  per_user constant integer := 5;
  per_day constant integer := 300;
begin
  if uid is null then
    raise exception 'sign in to use the AI planner' using errcode = '28000';
  end if;
  select coalesce(sum(count), 0) into everyone from private.ai_usage where day = current_date;
  if everyone >= per_day then
    raise exception 'the AI planner is busy today: try again tomorrow' using errcode = '53400';
  end if;
  insert into private.ai_usage as u (user_id, day, count) values (uid, current_date, 1)
    on conflict (user_id, day) do update set count = u.count + 1 where u.count < per_user
    returning count into mine;
  if mine is null then
    raise exception 'you have used the AI planner % times today: try again tomorrow', per_user using errcode = '53400';
  end if;
  return per_user - mine; -- requests left today
end $$;

revoke all on function public.use_ai_quota() from public, anon;
grant execute on function public.use_ai_quota() to authenticated;

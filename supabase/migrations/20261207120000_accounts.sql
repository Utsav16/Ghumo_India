-- Ghumo India, stage 1: accounts, and each traveller's own trip, preferences and saved places.
--
-- How this data is protected:
-- * The website talks to the database with the "publishable" key, which anyone can read in the page source.
-- * So every table has row-level security (RLS): Postgres checks every row against a rule, on every request.
-- * In this stage every rule is "only the signed-in owner": user_id = auth.uid(). auth.uid() is the user id inside
--   the login token Supabase gives a traveller when they sign in with Google.
-- * Without a login token (the "anon" role), nobody can read or write any of it.
-- * Column checks stop bad data at the door: wrong types, very long text, unknown destinations.
--
-- Run it once, in the Supabase dashboard: SQL Editor, New query, paste, Run.

-- Helper functions live in their own schema, which the website's API does not expose.
create schema if not exists private;

-- ---------------------------------------------------------------- tables

-- The destinations the app knows. Other tables refer to these ids, so an unknown id can't get in.
create table public.destinations (
  id   text primary key check (id ~ '^[a-z0-9-]{2,40}$'),
  name text not null check (char_length(name) between 1 and 80)
);

insert into public.destinations (id, name) values
  ('delhi', 'Delhi'), ('agra', 'Agra'), ('jaipur', 'Jaipur'), ('udaipur', 'Udaipur'), ('jodhpur', 'Jodhpur'),
  ('varanasi', 'Varanasi'), ('rishikesh', 'Rishikesh'), ('mumbai', 'Mumbai'), ('goa', 'Goa'), ('kochi', 'Kochi'),
  ('alleppey', 'Alleppey'), ('hampi', 'Hampi'), ('coorg', 'Coorg'), ('chikmagalur', 'Chikmagalur'), ('gokarna', 'Gokarna');

-- A traveller's card for travel-together. It stays hidden (visible = false) until they choose to show it.
create table public.profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  name       text not null check (char_length(name) between 1 and 40),
  country    text not null default '' check (char_length(country) <= 60),
  languages  text[] not null default '{}' check (cardinality(languages) <= 8 and char_length(array_to_string(languages, ',')) <= 240),
  age_range  text not null default '25-34' check (age_range in ('18-24', '25-34', '35-44', '45-59', '60+')),
  gender     text not null default 'undisclosed' check (gender in ('woman', 'man', 'nonbinary', 'undisclosed')),
  bio        text not null default '' check (char_length(bio) <= 400),
  budget     text not null default 'mid' check (budget in ('budget', 'mid', 'comfort')),
  pace       text not null default 'balanced' check (pace in ('relaxed', 'balanced', 'packed')),
  interests  text[] not null default '{}' check (cardinality(interests) <= 12 and char_length(array_to_string(interests, ',')) <= 240),
  women_only boolean not null default false, -- only women may message this traveller
  visible    boolean not null default false, -- shown to other travellers (used from stage 2)
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- The trip. One per traveller for now, in the same shape as in the app: stops = [{ "id", "dest", "nights" }].
create table public.trips (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  name       text not null default 'My India trip' check (char_length(name) between 1 and 60),
  start_date date,
  stops      jsonb not null default '[]' check (jsonb_typeof(stops) = 'array' and jsonb_array_length(stops) <= 20 and pg_column_size(stops) <= 8000),
  updated_at timestamptz not null default now()
);

-- Travel style, the booking-checklist ticks, and the last city looked at.
create table public.preferences (
  user_id      uuid primary key references auth.users (id) on delete cascade,
  month        smallint check (month between 1 and 12), -- null: no month chosen
  budget       text not null default 'mid' check (budget in ('budget', 'mid', 'comfort')),
  travel_group text not null default 'friends' check (travel_group in ('solo', 'couple', 'friends', 'family')),
  pace         text not null default 'balanced' check (pace in ('relaxed', 'balanced', 'packed')),
  interests    text[] not null default '{}' check (cardinality(interests) <= 12 and char_length(array_to_string(interests, ',')) <= 240),
  passport     text not null default '' check (char_length(passport) <= 20),
  checks       jsonb not null default '{}' check (jsonb_typeof(checks) = 'object' and pg_column_size(checks) <= 8000),
  last_dest    text references public.destinations (id) on delete set null,
  updated_at   timestamptz not null default now()
);

-- Saved places: their OpenStreetMap id and the few fields the app shows without loading the city.
create table public.saved_places (
  user_id  uuid not null references auth.users (id) on delete cascade,
  place_id text not null check (place_id ~ '^[nwr][0-9]{1,15}$'),
  dest     text not null references public.destinations (id),
  name     text not null check (char_length(name) between 1 and 120),
  cat      text not null check (cat in ('nature', 'heritage', 'sight', 'eat', 'stay')),
  sub      text not null default '' check (char_length(sub) <= 80),
  lat      double precision not null check (lat between 6 and 38),  -- India, roughly
  lon      double precision not null check (lon between 68 and 98),
  km       real not null default 0 check (km >= 0 and km < 1000),
  saved_at timestamptz not null default now(),
  primary key (user_id, place_id)
);

-- ---------------------------------------------------------------- checks that need code

-- updated_at is set by the database, so a client can't fake it.
create function private.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger touch_updated_at before update on public.profiles for each row execute function private.touch_updated_at();
create trigger touch_updated_at before update on public.trips for each row execute function private.touch_updated_at();
create trigger touch_updated_at before update on public.preferences for each row execute function private.touch_updated_at();

-- Every stop needs an id, a known destination, and a whole number of nights from 0 to 30.
create function private.check_trip_stops() returns trigger
language plpgsql set search_path = '' as $$
declare
  s jsonb;
begin
  if jsonb_typeof(new.stops) is distinct from 'array' then
    raise exception 'stops must be a list' using errcode = '22023';
  end if;
  for s in select value from jsonb_array_elements(new.stops) loop
    if jsonb_typeof(s) <> 'object'
       or jsonb_typeof(s -> 'id') is distinct from 'string' or char_length(s ->> 'id') > 40
       or jsonb_typeof(s -> 'dest') is distinct from 'string'
       or jsonb_typeof(s -> 'nights') is distinct from 'number' then
      raise exception 'each stop needs an id, a destination and nights' using errcode = '22023';
    end if;
    -- separate from the test above, so the cast only runs on a number
    if (s ->> 'nights')::numeric not between 0 and 30 or (s ->> 'nights')::numeric <> trunc((s ->> 'nights')::numeric) then
      raise exception 'nights must be a whole number from 0 to 30' using errcode = '22023';
    end if;
    if not exists (select 1 from public.destinations d where d.id = s ->> 'dest') then
      raise exception 'unknown destination: %', left(s ->> 'dest', 40) using errcode = '23503';
    end if;
  end loop;
  return new;
end $$;

create trigger check_trip_stops before insert or update of stops on public.trips
  for each row execute function private.check_trip_stops();

-- At most 500 saved places each, as in the app.
create function private.limit_saved_places() returns trigger
language plpgsql set search_path = '' as $$
begin
  if (select count(*) from public.saved_places where user_id = new.user_id) >= 500 then
    raise exception 'you can save up to 500 places' using errcode = '54000';
  end if;
  return new;
end $$;

create trigger limit_saved_places before insert on public.saved_places
  for each row execute function private.limit_saved_places();

-- ---------------------------------------------------------------- who may do what

alter table public.destinations enable row level security;
alter table public.profiles enable row level security;
alter table public.trips enable row level security;
alter table public.preferences enable row level security;
alter table public.saved_places enable row level security;

create policy "anyone can read destinations" on public.destinations
  for select to anon, authenticated using (true);

-- (select auth.uid()) rather than auth.uid(): Postgres then works it out once per query, not once per row.
create policy "owner only" on public.profiles
  for all to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy "owner only" on public.trips
  for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "owner only" on public.preferences
  for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "owner only" on public.saved_places
  for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Table privileges say what each role may try at all; the policies above then decide which rows.
revoke all on public.destinations, public.profiles, public.trips, public.preferences, public.saved_places from anon, authenticated;
grant select on public.destinations to anon, authenticated;
grant select, insert, update, delete on public.profiles, public.trips, public.preferences, public.saved_places to authenticated;

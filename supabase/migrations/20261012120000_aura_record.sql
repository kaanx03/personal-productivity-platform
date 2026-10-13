-- Aura's record in Supabase: the same tables as the desktop app's SQLite file
-- (src-tauri/migrations), so the same code turns the app's state into rows and back
-- (src/db/rows.ts). Every row carries its owner, and every table is closed to everyone but
-- the one owner account, signed in with its second factor (aal2). The rules are enforced
-- here, in the database: hiding a page in the app protects nothing.

-- ── The owner ───────────────────────────────────────────────────────────────
-- A schema the API does not expose: nothing in it can be read or written from a browser.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- The one account allowed in. Filled by `scripts/owner.mjs` with the service-role key,
-- never from the app. One row at most: a second owner cannot be added, only swapped in.
create table private.owner (
  user_id uuid primary key references auth.users (id) on delete cascade,
  added_at timestamptz not null default now()
);
create unique index owner_single on private.owner ((true));

-- Sign-in attempts, counted by the `sign-in` function to slow down guessing.
create table private.sign_in_attempts (
  id bigint generated always as identity primary key,
  ip text not null,
  at timestamptz not null default now()
);
create index sign_in_attempts_ip_at on private.sign_in_attempts (ip, at);

-- Whether the caller is the owner, signed in with the second factor. Security definer, so
-- it can read `private.owner`, which the caller cannot; it reveals nothing but a yes or no
-- about the caller itself.
create or replace function public.is_owner()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select auth.uid() is not null
     and coalesce(auth.jwt() ->> 'aal', '') = 'aal2'
     and exists (select 1 from private.owner o where o.user_id = auth.uid());
$$;
revoke all on function public.is_owner() from public;
grant execute on function public.is_owner() to authenticated;

-- Makes an account the owner, in place of any other. Only the service role may call it
-- (from `scripts/owner.mjs`).
create or replace function public.provision_owner(uid uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from private.owner where user_id <> uid;
  insert into private.owner (user_id) values (uid) on conflict do nothing;
$$;

-- Whether an account is the owner, for `scripts/owner.mjs status`. Service role only.
create or replace function public.owner_is(uid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from private.owner o where o.user_id = uid);
$$;
revoke all on function public.owner_is(uuid) from public, anon, authenticated;
grant execute on function public.owner_is(uuid) to service_role;

-- Signs an account out everywhere: its sessions go, and their refresh tokens with them, so
-- no device stays in past the hour its current token has left. For a changed password or
-- a removed authenticator (`scripts/owner.mjs`). Service role only.
create or replace function public.end_sessions(uid uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from auth.sessions where user_id = uid;
$$;
revoke all on function public.end_sessions(uuid) from public, anon, authenticated;
grant execute on function public.end_sessions(uuid) to service_role;
revoke all on function public.provision_owner(uuid) from public, anon, authenticated;
grant execute on function public.provision_owner(uuid) to service_role;

-- For the `sign-in` function (service role): records an attempt from an address and says
-- whether that address may try again (no more than 10 in 15 minutes), and whether all
-- addresses together are under 60 in 15 minutes. Old attempts are cleared as it goes.
create or replace function public.note_sign_in_attempt(from_ip text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  mine int;
  everyone int;
begin
  delete from private.sign_in_attempts where at < now() - interval '1 day';
  insert into private.sign_in_attempts (ip) values (from_ip);
  select count(*) into mine from private.sign_in_attempts
    where ip = from_ip and at > now() - interval '15 minutes';
  select count(*) into everyone from private.sign_in_attempts
    where at > now() - interval '15 minutes';
  return mine <= 10 and everyone <= 60;
end;
$$;
revoke all on function public.note_sign_in_attempt(text) from public, anon, authenticated;
grant execute on function public.note_sign_in_attempt(text) to service_role;

-- ── The record ──────────────────────────────────────────────────────────────
-- Types follow the SQLite file: text, double precision for REAL, bigint for INTEGER (two
-- of them are millisecond timestamps), JSON kept as text as the app writes it.

create table public.habits (
  user_id   uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id        text not null,
  name      text not null,
  type      text not null check (type in ('check', 'count')),
  target    double precision not null,
  unit      text not null default '',
  step      double precision not null default 1,
  days      text not null,
  created   text not null,
  category  text not null,
  per_week  bigint,
  archived  bigint not null default 0,
  sort      bigint not null default 0,
  primary key (user_id, id)
);

create table public.habit_logs (
  user_id   uuid not null default auth.uid() references auth.users (id) on delete cascade,
  date      text not null,
  habit_id  text not null,
  value     double precision not null,
  primary key (user_id, date, habit_id)
);

create table public.focus_log (
  user_id   uuid not null default auth.uid() references auth.users (id) on delete cascade,
  date      text not null,
  minutes   double precision not null,
  primary key (user_id, date)
);

create table public.topics (
  user_id   uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id        text not null,
  subject   text not null,
  name      text not null,
  status    text not null,
  minutes   double precision not null default 0,
  created   text not null,
  done_on   text,
  sort      bigint not null default 0,
  primary key (user_id, id)
);

create table public.meals (
  user_id   uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id        text not null,
  date      text not null,
  label     text not null default '',
  kcal      double precision not null,
  sort      bigint not null default 0,
  protein   double precision,
  fat       double precision,
  carbs     double precision,
  grams     double precision,
  portion   text,
  food      text,
  slot      text,
  primary key (user_id, id)
);

create table public.burns (
  user_id   uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id        text not null,
  date      text not null,
  label     text not null default '',
  kcal      double precision not null,
  sort      bigint not null default 0,
  primary key (user_id, id)
);

create table public.weights (
  user_id   uuid not null default auth.uid() references auth.users (id) on delete cascade,
  date      text not null,
  kg        double precision not null,
  primary key (user_id, date)
);

create table public.exercises (
  user_id   uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id        text not null,
  name      text not null,
  muscle    text not null,
  sort      bigint not null default 0,
  primary key (user_id, id)
);

create table public.programs (
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id            text not null,
  name          text not null,
  exercise_ids  text not null,
  sort          bigint not null default 0,
  primary key (user_id, id)
);

create table public.workouts (
  user_id   uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id        text not null,
  date      text not null,
  name      text not null,
  saved_at  bigint not null,
  exercises text not null,
  primary key (user_id, id)
);

create table public.days (
  user_id   uuid not null default auth.uid() references auth.users (id) on delete cascade,
  date      text not null,
  rating    bigint not null,
  text      text not null default '',
  closed_at bigint not null,
  primary key (user_id, date)
);

create table public.cycle_log (
  user_id   uuid not null default auth.uid() references auth.users (id) on delete cascade,
  date      text not null,
  flow      bigint not null default 0,
  symptoms  text not null default '[]',
  primary key (user_id, date)
);

create table public.quits (
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id          text not null,
  name        text not null,
  since       text not null,
  daily_cost  double precision,
  created     text not null,
  sort        bigint not null default 0,
  kind        text,
  primary key (user_id, id)
);

create table public.quit_resets (
  user_id   uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id        text not null,
  quit_id   text not null,
  started   text not null,
  ended     text not null,
  primary key (user_id, id)
);

create table public.steps (
  user_id   uuid not null default auth.uid() references auth.users (id) on delete cascade,
  date      text not null,
  count     bigint not null,
  primary key (user_id, date)
);

create table public.meta (
  user_id   uuid not null default auth.uid() references auth.users (id) on delete cascade,
  key       text not null,
  value     text not null,
  primary key (user_id, key)
);

create index habit_logs_habit on public.habit_logs (user_id, habit_id);
create index meals_date on public.meals (user_id, date);
create index burns_date on public.burns (user_id, date);
create index workouts_date on public.workouts (user_id, date);
create index quit_resets_quit on public.quit_resets (user_id, quit_id);

-- ── Who may touch it ────────────────────────────────────────────────────────
-- Row level security on every table, one rule for all four operations: the row is the
-- caller's, and the caller is the owner with the second factor. Nothing for `anon`.
do $$
declare
  t text;
begin
  foreach t in array array[
    'habits', 'habit_logs', 'focus_log', 'topics', 'meals', 'burns', 'weights',
    'exercises', 'programs', 'workouts', 'days', 'cycle_log', 'quits', 'quit_resets',
    'steps', 'meta'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('alter table public.%I force row level security', t);
    execute format('revoke all on public.%I from anon, public', t);
    execute format(
      'grant select, insert, update, delete on public.%I to authenticated', t);
    execute format(
      'create policy owner_only on public.%I as permissive for all to authenticated '
      || 'using (user_id = (select auth.uid()) and (select public.is_owner())) '
      || 'with check (user_id = (select auth.uid()) and (select public.is_owner()))', t);
    -- Changes reach the owner's other devices; Realtime applies the same policy.
    execute format('alter publication supabase_realtime add table public.%I', t);
  end loop;
end $$;

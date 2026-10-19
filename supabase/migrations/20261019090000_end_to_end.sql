-- The record, end-to-end encrypted (the owner's call, 19 October 2026).
--
-- Every row is sealed on the device before it is sent (`src/cloud/crypto.ts`): the server
-- keeps a name it cannot read (an HMAC of the row's table and key) and a sealed text
-- (AES-256-GCM). The data key that seals them is kept here only wrapped, once by a key drawn
-- from the person's password and once by their recovery key, neither of which the server
-- ever sees. What the server can tell is how many rows there are, how large, and when they
-- were written.
--
-- The tables that held the record in the open are dropped with everything in them: the
-- owner had the database emptied for this, and no one else had an account yet.

drop table if exists
  public.habits, public.habit_logs, public.focus_log, public.topics, public.meals,
  public.burns, public.weights, public.exercises, public.programs, public.workouts,
  public.days, public.cycle_log, public.quits, public.quit_resets, public.steps,
  public.meta
  cascade;

-- ── The sealed rows ─────────────────────────────────────────────────────────
-- `id` is the HMAC in base64url (43 characters); `data` a sealed text (`v1.` then base64url).
-- Neither check reads anything: they keep plain text from being stored by mistake.
create table public.records (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null check (id ~ '^[A-Za-z0-9_-]{43}$'),
  data text not null check (data ~ '^v1\.[A-Za-z0-9_-]+$' and length(data) <= 262144),
  primary key (user_id, id)
);

-- ── The data key, wrapped twice ─────────────────────────────────────────────
create table public.vault (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  by_password text not null check (by_password ~ '^v1\.[A-Za-z0-9_-]+$' and length(by_password) < 512),
  by_recovery text not null check (by_recovery ~ '^v1\.[A-Za-z0-9_-]+$' and length(by_recovery) < 512),
  updated_at timestamptz not null default now()
);

-- ── Who may touch them ──────────────────────────────────────────────────────
-- A person's own rows, and once they set up an authenticator, only after its code
-- (`mfa_ok`, `20261018100000_many_accounts.sql`). Nothing for anon; for the signed-in role
-- the four operations alone (no TRUNCATE, which row level security does not cover).
do $$
declare
  t text;
begin
  foreach t in array array['records', 'vault'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('alter table public.%I force row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format(
      'create policy own_rows on public.%I as permissive for all to authenticated '
      || 'using (user_id = (select auth.uid()) and (select public.mfa_ok())) '
      || 'with check (user_id = (select auth.uid()) and (select public.mfa_ok()))', t);
  end loop;
end $$;

-- A person's other devices hear of their changes; Realtime applies the same rule.
alter publication supabase_realtime add table public.records;

-- ── The pictures, sealed too ────────────────────────────────────────────────
-- A picture of one's own is sealed like a row before it is uploaded, so the bucket takes
-- sealed bytes alone: a JPEG sent in the open is refused.
update storage.buckets
set allowed_mime_types = array['application/octet-stream']
where id = 'pictures';

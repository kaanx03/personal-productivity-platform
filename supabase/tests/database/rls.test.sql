-- Who can touch a record, tested in the database itself: `npx supabase test db`.
-- Everything happens in one transaction and is rolled back.
--
-- Anyone may have an account (October 2026); each sees and changes their own rows alone,
-- and a person who set up a second factor is let in only once they have given it. The rows
-- are sealed on the device (end-to-end, 19 October 2026): the server keeps only sealed text,
-- and refuses anything that is not.
begin;
create extension if not exists pgtap with schema extensions;
-- On a hosted project the CLI connects as a login role of its own: the test runs as postgres,
-- and each role it takes on below is left by going back to postgres, not by a reset.
set local role postgres;
set local search_path = public, extensions;

select plan(43);

-- A sealed text and row names of the shape the app writes (`src/cloud/crypto.ts`).
create temporary table t (k text primary key, v text);
insert into t values
  ('sealed', 'v1.' || repeat('Ab3_-', 20)),
  ('a1', repeat('a', 43)), ('a2', repeat('b', 43)), ('b1', repeat('c', 43)),
  ('c1', repeat('d', 43)), ('c2', repeat('e', 43));
grant select on t to anon, authenticated;

-- Three people: Ana and Ben without a second factor, Cem with one set up.
insert into auth.users (id, email, aud, role)
values
  ('00000000-0000-4000-8000-00000000000a', 'ana@rls.test', 'authenticated', 'authenticated'),
  ('00000000-0000-4000-8000-00000000000b', 'ben@rls.test', 'authenticated', 'authenticated'),
  ('00000000-0000-4000-8000-00000000000c', 'cem@rls.test', 'authenticated', 'authenticated');
insert into auth.mfa_factors (id, user_id, friendly_name, factor_type, status, created_at, updated_at)
values (
  '00000000-0000-4000-8000-0000000000fc', '00000000-0000-4000-8000-00000000000c',
  'Aura', 'totp', 'verified', now(), now());

-- Ben and Cem each have a row and a vault of their own to be kept from the others.
insert into public.records (user_id, id, data) values
  ('00000000-0000-4000-8000-00000000000b', (select v from t where k = 'b1'), (select v from t where k = 'sealed')),
  ('00000000-0000-4000-8000-00000000000c', (select v from t where k = 'c1'), (select v from t where k = 'sealed'));
insert into public.vault (user_id, by_password, by_recovery) values
  ('00000000-0000-4000-8000-00000000000b', (select v from t where k = 'sealed'), (select v from t where k = 'sealed'));

-- ── The schema ──────────────────────────────────────────────────────────
select is(
  (select count(*)::int from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r' and not (c.relrowsecurity and c.relforcerowsecurity)),
  0,
  'every public table has row level security, forced'
);
select is(
  (select count(*)::int from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r'
      and not exists (select 1 from pg_policies p where p.schemaname = 'public' and p.tablename = c.relname)),
  0,
  'every public table has a policy'
);
select is(
  (select count(*)::int from information_schema.role_table_grants
    where table_schema = 'public' and grantee = 'anon'),
  0,
  'anon is granted nothing on any table'
);
select is(
  (select count(*)::int from information_schema.role_table_grants
    where table_schema = 'public' and grantee = 'authenticated'
      and privilege_type not in ('SELECT', 'INSERT', 'UPDATE', 'DELETE')),
  0,
  'the signed-in role has the four operations alone (no TRUNCATE)'
);
select hasnt_table('public', 'habits', 'the tables that held the record in the open are gone');
select hasnt_table('public', 'meta', '...all of them');
select hasnt_function('public', 'is_owner', 'there is no owner any more');

-- ── Nobody signed in ────────────────────────────────────────────────────
set local role anon;
select throws_ok('select * from public.records', '42501', null, 'anon cannot read the rows');
select throws_ok('select * from public.vault', '42501', null, 'anon cannot read a vault');
select throws_ok(
  $$insert into public.records (user_id, id, data) values ('00000000-0000-4000-8000-00000000000a', (select v from t where k = 'a1'), (select v from t where k = 'sealed'))$$,
  '42501', null, 'anon cannot write');
select throws_ok('select public.mfa_ok()', '42501', null, 'anon cannot ask about a second factor');
set local role postgres;

-- ── Ana, signed in with her password (she has no second factor) ─────────
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated","aal":"aal1"}';
select lives_ok(
  $$insert into public.records (id, data) values ((select v from t where k = 'a1'), (select v from t where k = 'sealed'))$$,
  'Ana can write a sealed row of her own (her id filled in)');
select lives_ok(
  $$insert into public.vault (by_password, by_recovery) values ((select v from t where k = 'sealed'), (select v from t where k = 'sealed'))$$,
  'Ana can keep her vault');
select is((select count(*)::int from public.records), 1, 'Ana reads her own row, and only hers');
select is((select count(*)::int from public.vault), 1, 'Ana reads her own vault, and only hers');
select throws_ok(
  $$insert into public.records (id, data) values ((select v from t where k = 'a2'), 'my journal, in the open')$$,
  '23514', null, 'a row that is not sealed text is refused');
select throws_ok(
  $$insert into public.records (id, data) values ('2026-10-19:habit_logs', (select v from t where k = 'sealed'))$$,
  '23514', null, 'a row name that says what it is is refused');
select throws_ok(
  $$insert into public.records (user_id, id, data) values ('00000000-0000-4000-8000-00000000000b', (select v from t where k = 'a2'), (select v from t where k = 'sealed'))$$,
  '42501', null, 'Ana cannot write a row as Ben');
select throws_ok(
  $$insert into public.vault (user_id, by_password, by_recovery) values ('00000000-0000-4000-8000-00000000000c', (select v from t where k = 'sealed'), (select v from t where k = 'sealed'))$$,
  '42501', null, 'Ana cannot put a vault under Cem');
select lives_ok($$update public.records set data = (select v from t where k = 'sealed') || 'x' where user_id = '00000000-0000-4000-8000-00000000000b'$$,
  'an update of Ben''s row runs');
select lives_ok($$delete from public.records where user_id = '00000000-0000-4000-8000-00000000000b'$$,
  'a delete of Ben''s row runs');
select lives_ok($$update public.vault set by_password = (select v from t where k = 'sealed') || 'x' where user_id = '00000000-0000-4000-8000-00000000000b'$$,
  'an update of Ben''s vault runs');
select throws_ok('truncate public.records', '42501', null, 'Ana cannot empty the table');
select throws_ok('select * from private.sign_in_attempts', '42501', null, 'the private schema is closed');
select throws_ok($$select public.note_sign_in_attempt('1.2.3.4')$$,
  '42501', null, 'the app cannot touch the attempt counter');
set local role postgres;
select is(
  (select count(*)::int from public.records where user_id = '00000000-0000-4000-8000-00000000000b'
     and data = (select v from t where k = 'sealed')), 1,
  '...and Ben''s row is untouched');
select is(
  (select by_password from public.vault where user_id = '00000000-0000-4000-8000-00000000000b'),
  (select v from t where k = 'sealed'),
  '...and his vault too');

-- ── Ben sees his own, not Ana's ─────────────────────────────────────────
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-00000000000b","role":"authenticated","aal":"aal1"}';
select is((select count(*)::int from public.records), 1, 'Ben reads one row');
select is((select id from public.records), (select v from t where k = 'b1'), '...his own');
select is((select count(*)::int from public.vault), 1, 'Ben reads his own vault alone');
set local role postgres;

-- ── Cem, who set up a second factor ─────────────────────────────────────
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-00000000000c","role":"authenticated","aal":"aal1"}';
select is((select count(*)::int from public.records), 0, 'Cem with the password alone reads nothing');
select throws_ok(
  $$insert into public.records (id, data) values ((select v from t where k = 'c2'), (select v from t where k = 'sealed'))$$,
  '42501', null, 'Cem with the password alone cannot write');
set local role postgres;

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-00000000000c","role":"authenticated","aal":"aal2"}';
select is((select count(*)::int from public.records), 1, 'Cem with his code reads his own row');
select lives_ok(
  $$insert into public.records (id, data) values ((select v from t where k = 'c2'), (select v from t where k = 'sealed'))$$,
  'Cem with his code can write');
set local role postgres;

-- ── The pictures bucket ─────────────────────────────────────────────────
select is(
  (select public from storage.buckets where id = 'pictures'), false, 'the pictures bucket is private');
select is(
  (select allowed_mime_types from storage.buckets where id = 'pictures'),
  array['application/octet-stream'],
  'it takes sealed bytes alone');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated","aal":"aal1"}';
select lives_ok(
  $$insert into storage.objects (bucket_id, name) values ('pictures', '00000000-0000-4000-8000-00000000000a/1.jpg')$$,
  'Ana keeps a picture in her own folder');
select throws_ok(
  $$insert into storage.objects (bucket_id, name) values ('pictures', '00000000-0000-4000-8000-00000000000b/1.jpg')$$,
  '42501', null, 'not in Ben''s folder');
set local role postgres;

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-00000000000b","role":"authenticated","aal":"aal1"}';
select is((select count(*)::int from storage.objects where bucket_id = 'pictures'), 0,
  'Ben does not see Ana''s picture');
set local role postgres;

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-00000000000c","role":"authenticated","aal":"aal1"}';
select throws_ok(
  $$insert into storage.objects (bucket_id, name) values ('pictures', '00000000-0000-4000-8000-00000000000c/1.jpg')$$,
  '42501', null, 'Cem with the password alone cannot add a picture');
set local role postgres;

set local role anon;
select is((select count(*)::int from storage.objects where bucket_id = 'pictures'), 0,
  'anon sees no picture');
set local role postgres;

-- ── A deleted account takes its record with it ──────────────────────────
delete from auth.users where id = '00000000-0000-4000-8000-00000000000b';
select is(
  (select count(*)::int from public.records where user_id = '00000000-0000-4000-8000-00000000000b')
  + (select count(*)::int from public.vault where user_id = '00000000-0000-4000-8000-00000000000b'),
  0,
  'deleting Ben deletes his rows and his vault');
select is(
  (select count(*)::int from public.records where user_id in (
    '00000000-0000-4000-8000-00000000000a', '00000000-0000-4000-8000-00000000000c')), 3,
  '...and no one else''s');

select * from finish();
rollback;

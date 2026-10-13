-- Who can touch the record, tested in the database itself: `npx supabase test db`.
-- Everything happens in one transaction and is rolled back.
begin;
create extension if not exists pgtap with schema extensions;
-- On a hosted project the CLI connects as a login role of its own: the test runs as postgres,
-- and each role it takes on below is left by going back to postgres, not by a reset.
set local role postgres;
set local search_path = public, extensions;

select plan(31);

-- Two accounts: the owner, and someone who is not.
insert into auth.users (id, email, aud, role)
values
  ('00000000-0000-4000-8000-000000000001', 'owner@rls.test', 'authenticated', 'authenticated'),
  ('00000000-0000-4000-8000-000000000002', 'other@rls.test', 'authenticated', 'authenticated');
select public.provision_owner('00000000-0000-4000-8000-000000000001');

-- ── Every table is closed ───────────────────────────────────────────────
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

-- ── Nobody signed in ────────────────────────────────────────────────────
set local role anon;
select throws_ok('select * from public.habits', '42501', null, 'anon cannot read');
select throws_ok(
  $$insert into public.steps (user_id, date, count) values ('00000000-0000-4000-8000-000000000001', '2026-01-01', 1)$$,
  '42501', null, 'anon cannot write');
select throws_ok($$select public.provision_owner('00000000-0000-4000-8000-000000000002')$$,
  '42501', null, 'anon cannot make an owner');
set local role postgres;

-- ── The owner with the second factor ────────────────────────────────────
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}';
select lives_ok(
  $$insert into public.steps (user_id, date, count) values ('00000000-0000-4000-8000-000000000001', '2026-01-01', 1000)$$,
  'the owner at aal2 can write');
select is((select count(*)::int from public.steps), 1, 'the owner at aal2 reads it back');
select lives_ok(
  $$update public.steps set count = 2000 where date = '2026-01-01'$$, 'the owner at aal2 can change it');
select throws_ok(
  $$insert into public.steps (user_id, date, count) values ('00000000-0000-4000-8000-000000000002', '2026-01-02', 1)$$,
  '42501', null, 'the owner cannot write a row as someone else');
select throws_ok($$select public.provision_owner('00000000-0000-4000-8000-000000000002')$$,
  '42501', null, 'the owner cannot make another owner from the app');
select throws_ok($$select public.note_sign_in_attempt('1.2.3.4')$$,
  '42501', null, 'the app cannot touch the attempt counter');
select throws_ok('select * from private.owner', '42501', null, 'the private schema is closed');
set local role postgres;

-- ── The owner with the password only ────────────────────────────────────
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1"}';
select is((select count(*)::int from public.steps), 0, 'the owner at aal1 reads nothing');
select throws_ok(
  $$insert into public.steps (user_id, date, count) values ('00000000-0000-4000-8000-000000000001', '2026-01-03', 1)$$,
  '42501', null, 'the owner at aal1 cannot write');
select lives_ok('delete from public.steps', 'a delete at aal1 runs');
set local role postgres;
select is((select count(*)::int from public.steps), 1, '...and removes nothing');

-- ── Someone else, even with a second factor ─────────────────────────────
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal2"}';
select is((select count(*)::int from public.steps), 0, 'another account reads nothing');
select throws_ok(
  $$insert into public.steps (user_id, date, count) values ('00000000-0000-4000-8000-000000000002', '2026-01-04', 1)$$,
  '42501', null, 'another account cannot write, even its own rows');
select lives_ok('update public.steps set count = 0', 'an update from another account runs');
set local role postgres;
select is(
  (select count(*)::int from public.steps where count = 2000), 1, '...and changes nothing');

-- ── The pictures bucket ─────────────────────────────────────────────────
select is(
  (select public from storage.buckets where id = 'pictures'), false, 'the pictures bucket is private');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}';
select lives_ok(
  $$insert into storage.objects (bucket_id, name) values ('pictures', '00000000-0000-4000-8000-000000000001/1.jpg')$$,
  'the owner at aal2 keeps a picture in their own folder');
select throws_ok(
  $$insert into storage.objects (bucket_id, name) values ('pictures', '00000000-0000-4000-8000-000000000002/1.jpg')$$,
  '42501', null, 'not in anyone else''s folder');
set local role postgres;

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1"}';
select is((select count(*)::int from storage.objects where bucket_id = 'pictures'), 0,
  'the owner at aal1 sees no picture');
select throws_ok(
  $$insert into storage.objects (bucket_id, name) values ('pictures', '00000000-0000-4000-8000-000000000001/2.jpg')$$,
  '42501', null, 'the owner at aal1 cannot add one');
set local role postgres;

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal2"}';
select is((select count(*)::int from storage.objects where bucket_id = 'pictures'), 0,
  'another account sees no picture');
select throws_ok(
  $$insert into storage.objects (bucket_id, name) values ('pictures', '00000000-0000-4000-8000-000000000002/1.jpg')$$,
  '42501', null, 'another account cannot keep one, even in its own folder');
set local role postgres;

set local role anon;
select is((select count(*)::int from storage.objects where bucket_id = 'pictures'), 0,
  'anon sees no picture');
set local role postgres;

-- ── One owner at most ───────────────────────────────────────────────────
select throws_ok(
  $$insert into private.owner (user_id) values ('00000000-0000-4000-8000-000000000002')$$,
  '23505', null, 'a second owner cannot be added');
select public.provision_owner('00000000-0000-4000-8000-000000000002');
select results_eq(
  'select user_id from private.owner',
  $$values ('00000000-0000-4000-8000-000000000002'::uuid)$$,
  'making an owner replaces the one before');

select * from finish();
rollback;

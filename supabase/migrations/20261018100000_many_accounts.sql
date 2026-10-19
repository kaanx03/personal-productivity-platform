-- Aura opens to everyone (the owner's call, October 2026): anyone signs up with an email,
-- confirms it with a code, and keeps a record of their own. Every row already carries its
-- owner (`user_id`, first in every primary key); what kept everyone else out was the rule
-- that admitted one account alone (`is_owner`). Each rule now admits a person to their own
-- rows, and nothing else.
--
-- A second factor is the person's choice. Once one is set up it is asked for: a session
-- that has not given it (aal1) is let into nothing, as the owner's always was.

-- ── Whether the caller has given the second factor they set up ──────────────
-- True for a session at aal2, and for a person with no verified factor. Security definer,
-- since `auth.mfa_factors` is closed to the signed-in role; it says only yes or no, and only
-- about the caller.
create or replace function public.mfa_ok()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(auth.jwt() ->> 'aal', '') = 'aal2'
      or not exists (
        select 1 from auth.mfa_factors f
        where f.user_id = auth.uid() and f.status = 'verified'
      );
$$;
revoke all on function public.mfa_ok() from public, anon;
grant execute on function public.mfa_ok() to authenticated;

-- ── Every table: a person's own rows ─────────────────────────────────────────
-- In place of each `owner_only` rule, so no table is left without one.
do $$
declare
  t text;
begin
  for t in
    select tablename from pg_policies where schemaname = 'public' and policyname = 'owner_only'
  loop
    execute format('drop policy owner_only on public.%I', t);
    execute format(
      'create policy own_rows on public.%I as permissive for all to authenticated '
      || 'using (user_id = (select auth.uid()) and (select public.mfa_ok())) '
      || 'with check (user_id = (select auth.uid()) and (select public.mfa_ok()))', t);
  end loop;
end $$;

-- ── The pictures: each person's own folder ───────────────────────────────────
drop policy pictures_owner_read on storage.objects;
drop policy pictures_owner_add on storage.objects;
drop policy pictures_owner_change on storage.objects;
drop policy pictures_owner_remove on storage.objects;

create policy pictures_own_read on storage.objects
  for select to authenticated
  using (
    bucket_id = 'pictures'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select public.mfa_ok())
  );

create policy pictures_own_add on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'pictures'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select public.mfa_ok())
  );

create policy pictures_own_change on storage.objects
  for update to authenticated
  using (
    bucket_id = 'pictures'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select public.mfa_ok())
  )
  with check (
    bucket_id = 'pictures'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select public.mfa_ok())
  );

create policy pictures_own_remove on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'pictures'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select public.mfa_ok())
  );

-- ── No owner any more ────────────────────────────────────────────────────────
-- `end_sessions` stays (the admin script signs an account out everywhere with it), and so
-- do the sign-in attempts and `note_sign_in_attempt`: the `sign-in` function an older app
-- calls still uses them until every device has the new app.
drop function public.is_owner();
drop function public.provision_owner(uuid);
drop function public.owner_is(uuid);
drop table private.owner;

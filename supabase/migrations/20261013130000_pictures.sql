-- Pictures of the owner's own for the Study page (they were kept in each device's
-- IndexedDB): a private bucket, each under the owner's id (`<uid>/<id>.jpg` and
-- `<uid>/<id>-thumb.jpg`), JPEG only, at most 4 MB each (the app sends about 0.3 MB).
-- The same rule as every table: only the owner, signed in with the second factor, and only
-- within their own folder. Nothing for anon; no public URL.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('pictures', 'pictures', false, 4194304, array['image/jpeg'])
on conflict (id) do update
  set public = false, file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create policy pictures_owner_read on storage.objects
  for select to authenticated
  using (
    bucket_id = 'pictures'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select public.is_owner())
  );

create policy pictures_owner_add on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'pictures'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select public.is_owner())
  );

create policy pictures_owner_change on storage.objects
  for update to authenticated
  using (
    bucket_id = 'pictures'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select public.is_owner())
  )
  with check (
    bucket_id = 'pictures'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select public.is_owner())
  );

create policy pictures_owner_remove on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'pictures'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select public.is_owner())
  );

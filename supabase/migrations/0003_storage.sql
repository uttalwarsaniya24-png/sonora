-- ============================================================
-- SONORA · 0003 · Storage buckets for user images
-- avatars            → 2 MB max, JPG/PNG/WebP
-- collection-covers  → 5 MB max, JPG/PNG/WebP
-- Files must be stored under a folder named after the user's id:
--   avatars/<user-id>/avatar.webp
-- so nobody can overwrite anyone else's files.
-- Buckets are public-read (images appear on public profiles).
-- ============================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('avatars',           'avatars',           true, 2097152, array['image/jpeg', 'image/png', 'image/webp']),
  ('collection-covers', 'collection-covers', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create policy "storage: read own folder" on storage.objects for select to authenticated
  using (bucket_id in ('avatars', 'collection-covers') and (storage.foldername(name))[1] = (select auth.uid()::text));

create policy "storage: upload into own folder" on storage.objects for insert to authenticated
  with check (bucket_id in ('avatars', 'collection-covers') and (storage.foldername(name))[1] = (select auth.uid()::text));

create policy "storage: replace own files" on storage.objects for update to authenticated
  using (bucket_id in ('avatars', 'collection-covers') and (storage.foldername(name))[1] = (select auth.uid()::text))
  with check (bucket_id in ('avatars', 'collection-covers') and (storage.foldername(name))[1] = (select auth.uid()::text));

create policy "storage: delete own files" on storage.objects for delete to authenticated
  using (bucket_id in ('avatars', 'collection-covers') and (storage.foldername(name))[1] = (select auth.uid()::text));

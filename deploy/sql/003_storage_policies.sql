-- Aturan akses Supabase Storage untuk bucket gambar portfolio.
-- Dump migrasi hanya membawa policy schema "public", jadi policy storage.objects
-- perlu dibuat ulang di VPS. Aman dijalankan berulang kali.
--
--   PGPW="$(sudo grep '^POSTGRES_PASSWORD=' /opt/supabase/docker/.env | cut -d= -f2-)"
--   docker exec -i -e PGPASSWORD="$PGPW" supabase-db \
--     psql -h localhost -U supabase_admin -d postgres -v ON_ERROR_STOP=1 -f - < deploy/sql/003_storage_policies.sql

begin;

-- Semua orang boleh melihat gambar (bucket-nya public).
drop policy if exists "Porto images: public read" on storage.objects;
create policy "Porto images: public read" on storage.objects
  for select using (bucket_id in ('projects', 'avatars', 'project-images', 'project'));

-- Hanya admin yang login boleh upload, ganti, dan hapus.
drop policy if exists "Porto images: authenticated insert" on storage.objects;
create policy "Porto images: authenticated insert" on storage.objects
  for insert to authenticated
  with check (bucket_id in ('projects', 'avatars', 'project-images', 'project'));

drop policy if exists "Porto images: authenticated update" on storage.objects;
create policy "Porto images: authenticated update" on storage.objects
  for update to authenticated
  using (bucket_id in ('projects', 'avatars', 'project-images', 'project'))
  with check (bucket_id in ('projects', 'avatars', 'project-images', 'project'));

drop policy if exists "Porto images: authenticated delete" on storage.objects;
create policy "Porto images: authenticated delete" on storage.objects
  for delete to authenticated
  using (bucket_id in ('projects', 'avatars', 'project-images', 'project'));

commit;

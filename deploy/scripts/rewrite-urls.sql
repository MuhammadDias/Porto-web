-- Ganti semua URL gambar lama (https://<ref>.supabase.co/...) di tabel public
-- menjadi URL Supabase baru di VPS. Berlaku untuk semua kolom text/varchar/jsonb
-- (projects.image_url, profiles.avatar_url, dll).
--
-- Pemakaian (di VPS):
--   source <(grep POSTGRES_PASSWORD /opt/supabase/docker/.env)
--   docker exec -i -e PGPASSWORD="$POSTGRES_PASSWORD" supabase-db \
--     psql -h localhost -U supabase_admin -d postgres \
--     -v old=https://foxaytqwoinxlukzbdfx.supabase.co \
--     -v new=https://supabase.domainmu.com \
--     -f - < deploy/scripts/rewrite-urls.sql

select set_config('migr.old', :'old', false), set_config('migr.new', :'new', false);

do $$
declare
  r record;
  n bigint;
  old_url text := current_setting('migr.old');
  new_url text := current_setting('migr.new');
begin
  for r in
    select c.table_name, c.column_name, c.data_type
    from information_schema.columns c
    join information_schema.tables t
      on t.table_schema = c.table_schema and t.table_name = c.table_name
    where c.table_schema = 'public'
      and t.table_type = 'BASE TABLE'
      and c.data_type in ('text', 'character varying', 'jsonb')
  loop
    if r.data_type = 'jsonb' then
      execute format(
        'update public.%I set %I = replace(%I::text, $1, $2)::jsonb where %I::text like $3',
        r.table_name, r.column_name, r.column_name, r.column_name)
        using old_url, new_url, '%' || old_url || '%';
    else
      execute format(
        'update public.%I set %I = replace(%I, $1, $2) where %I like $3',
        r.table_name, r.column_name, r.column_name, r.column_name)
        using old_url, new_url, '%' || old_url || '%';
    end if;
    get diagnostics n = row_count;
    if n > 0 then
      raise notice '%.%: % baris diupdate', r.table_name, r.column_name, n;
    end if;
  end loop;
end $$;

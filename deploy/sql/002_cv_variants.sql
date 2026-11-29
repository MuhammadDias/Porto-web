-- CV v2: varian CV, judul pendek & role project, cache AI, nomor HP privat, urutan section.
-- Aman dijalankan berulang kali (idempotent). Jalankan SETELAH 001_cv.sql.
--
-- VPS (Supabase self-hosted):
--   PGPW="$(sudo grep '^POSTGRES_PASSWORD=' /opt/supabase/docker/.env | cut -d= -f2-)"
--   docker exec -i -e PGPASSWORD="$PGPW" supabase-db \
--     psql -h localhost -U supabase_admin -d postgres -v ON_ERROR_STOP=1 -f - < deploy/sql/002_cv_variants.sql

begin;

-- 1. Project: judul pendek khusus CV + peran (dipisah dari tags).
alter table public.projects add column if not exists cv_title text;
alter table public.projects add column if not exists role text;

-- 2. Cache hasil AI: { input_hash, summary, bullets, generated_at }.
--    Kalau cv_bullets berbeda dari cv_ai.bullets, berarti sudah diedit manual -> tidak ditimpa.
alter table public.projects    add column if not exists cv_ai jsonb;
alter table public.experiences add column if not exists cv_ai jsonb;

-- 3. Pengaturan CV.
alter table public.cv_profile add column if not exists education_first boolean not null default true;
alter table public.cv_profile add column if not exists hide_phone_public boolean not null default false;

-- 4. Nomor HP asli disimpan di tabel yang hanya bisa dibaca admin (cv_profile bisa dibaca publik).
create table if not exists public.cv_private (
  id uuid primary key default gen_random_uuid(),
  phone text,
  updated_at timestamptz not null default now()
);
alter table public.cv_private enable row level security;
drop policy if exists "Authenticated all" on public.cv_private;
create policy "Authenticated all" on public.cv_private for all to authenticated using (true) with check (true);
revoke all on public.cv_private from anon;
grant select, insert, update, delete on public.cv_private to authenticated;

insert into public.cv_private (phone)
select phone from public.cv_profile
where phone is not null and not exists (select 1 from public.cv_private)
limit 1;

-- 5. Varian CV (mis. "Multimedia / Design" dan "Developer").
create table if not exists public.cv_variants (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null,
  headline text,
  target_role text,
  summary text,
  project_ids jsonb not null default '[]'::jsonb,     -- urutan = urutan di CV
  experience_ids jsonb not null default '[]'::jsonb,
  is_default boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists cv_variants_slug_key on public.cv_variants (slug);

alter table public.cv_variants enable row level security;
drop policy if exists "Public read" on public.cv_variants;
drop policy if exists "Authenticated write" on public.cv_variants;
create policy "Public read" on public.cv_variants for select using (true);
create policy "Authenticated write" on public.cv_variants for all to authenticated using (true) with check (true);
grant select on public.cv_variants to anon, authenticated;
grant insert, update, delete on public.cv_variants to authenticated;

notify pgrst, 'reload schema';

commit;

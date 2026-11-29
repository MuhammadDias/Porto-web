-- CV ATS: data tambahan + toggle "tampilkan di CV".
-- Aman dijalankan berulang kali (idempotent).
--
-- VPS (Supabase self-hosted):
--   PGPW="$(sudo grep '^POSTGRES_PASSWORD=' /opt/supabase/docker/.env | cut -d= -f2-)"
--   docker exec -i -e PGPASSWORD="$PGPW" supabase-db \
--     psql -h localhost -U supabase_admin -d postgres -v ON_ERROR_STOP=1 -f - < deploy/sql/001_cv.sql

begin;

-- 1. Toggle per item. Default true: data lama otomatis masuk CV.
alter table public.projects    add column if not exists show_in_cv boolean not null default true;
alter table public.experiences add column if not exists show_in_cv boolean not null default true;
alter table public.skills      add column if not exists show_in_cv boolean not null default true;

-- Teks CV hasil AI (bisa diedit admin). Kosong = CV memakai deskripsi biasa.
alter table public.projects    add column if not exists role_notes text;
alter table public.projects    add column if not exists cv_summary text;
alter table public.projects    add column if not exists cv_bullets jsonb not null default '[]'::jsonb;
alter table public.experiences add column if not exists cv_bullets jsonb not null default '[]'::jsonb;

-- 2. Data CV yang tidak ada di profil (1 baris saja).
create table if not exists public.cv_profile (
  id uuid primary key default gen_random_uuid(),
  full_name text,
  headline text,
  target_role text,
  summary text,
  email text,
  phone text,
  location text,
  linkedin text,
  github text,
  website text,
  languages jsonb not null default '[]'::jsonb,   -- [{ "name": "English", "level": "Professional" }]
  cv_language text not null default 'en' check (cv_language in ('en', 'id')),
  updated_at timestamptz not null default now()
);

alter table public.cv_profile add column if not exists target_role text;

-- 3. Pendidikan.
create table if not exists public.education (
  id uuid primary key default gen_random_uuid(),
  institution text not null,
  degree text,
  field text,
  start_date date,
  end_date date,
  current boolean not null default false,
  gpa text,
  description text,
  show_in_cv boolean not null default true,
  created_at timestamptz not null default now()
);

-- 4. Sertifikasi.
create table if not exists public.certifications (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  issuer text,
  issue_date date,
  credential_url text,
  show_in_cv boolean not null default true,
  created_at timestamptz not null default now()
);

-- 5. RLS: semua orang boleh baca (halaman /cv publik), hanya user login yang boleh ubah
--    (sama seperti tabel projects / experiences / skills).
do $$
declare t text;
begin
  foreach t in array array['cv_profile', 'education', 'certifications'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "Public read" on public.%I', t);
    execute format('drop policy if exists "Authenticated write" on public.%I', t);
    execute format('create policy "Public read" on public.%I for select using (true)', t);
    execute format('create policy "Authenticated write" on public.%I for all to authenticated using (true) with check (true)', t);
    execute format('grant select on public.%I to anon, authenticated', t);
    execute format('grant insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

-- 6. Isi baris cv_profile pertama dari profil yang sudah ada.
insert into public.cv_profile (full_name, headline, summary)
select p.name,
       nullif(split_part(coalesce(p.bio, ''), E'\n', 1), ''),
       nullif(trim(substr(coalesce(p.bio, ''), length(split_part(coalesce(p.bio, ''), E'\n', 1)) + 1)), '')
from public.profiles p
where not exists (select 1 from public.cv_profile)
order by p.updated_at nulls last
limit 1;

-- PostgREST perlu tahu ada tabel/kolom baru.
notify pgrst, 'reload schema';

commit;

#!/usr/bin/env bash
# Pindahkan database (schema + data + user auth) dari Supabase cloud ke Supabase self-hosted.
#
# Pemakaian (di VPS, setelah setup-supabase.sh):
#   OLD_DB_URL='postgresql://postgres.<ref>:<PASSWORD>@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres' \
#     bash deploy/scripts/migrate-db.sh
#
# OLD_DB_URL: Supabase Dashboard -> tombol "Connect" -> "Session pooler" (IPv4).
#
# Restore dijalankan dalam 1 transaksi: kalau ada error, database baru tidak berubah sama sekali.
set -euo pipefail

: "${OLD_DB_URL:?Set OLD_DB_URL dulu (connection string Session pooler dari Supabase cloud)}"
SUPABASE_DIR="${SUPABASE_DIR:-/opt/supabase/docker}"
DB_CONTAINER="${DB_CONTAINER:-supabase-db}"
WORK="${WORK_DIR:-$HOME/supabase-dump-$(date +%Y%m%d-%H%M%S)}"

POSTGRES_PASSWORD="$( (cat "$SUPABASE_DIR/.env" 2>/dev/null || sudo cat "$SUPABASE_DIR/.env") | grep '^POSTGRES_PASSWORD=' | cut -d= -f2-)"
mkdir -p "$WORK"

echo "📤 Dump dari Supabase cloud ke $WORK ..."
npx -y supabase@latest db dump --db-url "$OLD_DB_URL" -f "$WORK/roles.sql" --role-only
npx -y supabase@latest db dump --db-url "$OLD_DB_URL" -f "$WORK/schema.sql"
npx -y supabase@latest db dump --db-url "$OLD_DB_URL" -f "$WORK/data.sql" --use-copy --data-only

# Jaga-jaga kalau image Postgres self-hosted lebih lama dari PG17:
# 'transaction_timeout' hanya dikenal PG17+, jadi dihapus (tidak berpengaruh di PG17).
sed -i '/^SET transaction_timeout/d' "$WORK"/*.sql

{
  cat "$WORK/roles.sql"
  cat "$WORK/schema.sql"
  echo "SET session_replication_role = replica;"
  cat "$WORK/data.sql"
} > "$WORK/restore.sql"

echo "📥 Restore ke container $DB_CONTAINER ..."
docker exec -i -e PGPASSWORD="$POSTGRES_PASSWORD" "$DB_CONTAINER" \
  psql -h localhost -U supabase_admin -d postgres \
  -v ON_ERROR_STOP=1 --single-transaction -f - < "$WORK/restore.sql"

echo "🔎 Cek jumlah baris:"
docker exec -i -e PGPASSWORD="$POSTGRES_PASSWORD" "$DB_CONTAINER" \
  psql -h localhost -U supabase_admin -d postgres -c "
    select 'auth.users' as tabel, count(*) from auth.users
    union all select 'storage.buckets', count(*) from storage.buckets
    union all select 'projects', count(*) from public.projects
    union all select 'profiles', count(*) from public.profiles
    union all select 'skills', count(*) from public.skills
    union all select 'experiences', count(*) from public.experiences;"

echo "✅ Database selesai dipindah. File dump disimpan di $WORK (simpan sebagai backup)."

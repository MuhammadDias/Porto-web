#!/usr/bin/env bash
# Backup harian database Supabase self-hosted (simpan 14 hari terakhir).
# Pasang di cron (sudo crontab -e):
#   30 3 * * * bash /var/www/porto-web/deploy/scripts/backup-db.sh >> /var/log/porto-backup.log 2>&1
set -euo pipefail

SUPABASE_DIR="${SUPABASE_DIR:-/opt/supabase/docker}"
BACKUP_DIR="${BACKUP_DIR:-/var/backups/supabase}"
KEEP_DAYS="${KEEP_DAYS:-14}"
POSTGRES_PASSWORD="$(grep '^POSTGRES_PASSWORD=' "$SUPABASE_DIR/.env" | cut -d= -f2-)"

mkdir -p "$BACKUP_DIR"
file="$BACKUP_DIR/postgres-$(date +%Y%m%d-%H%M).sql.gz"

docker exec -e PGPASSWORD="$POSTGRES_PASSWORD" supabase-db \
  pg_dumpall -h localhost -U supabase_admin --clean --if-exists | gzip > "$file"

# File storage (gambar)
tar -czf "$BACKUP_DIR/storage-$(date +%Y%m%d-%H%M).tar.gz" -C "$SUPABASE_DIR/volumes" storage

find "$BACKUP_DIR" -type f -mtime +"$KEEP_DAYS" -delete
echo "$(date) ✅ backup: $file"

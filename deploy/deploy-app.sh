#!/usr/bin/env bash
# Build & deploy website ke VPS. Jalankan dari root repo setiap kali ada update:
#   bash deploy/deploy-app.sh
set -euo pipefail

cd "$(dirname "$0")/.."
WEB_ROOT="${WEB_ROOT:-/var/www/porto}"

[ -f .env ] || { echo "❌ .env belum ada. Lihat deploy/.env.vps.example"; exit 1; }

if [ "${SKIP_PULL:-}" != "1" ]; then
  git pull --ff-only || echo "⚠️  git pull dilewati"
fi
npm ci --no-audit --no-fund
npm run build

# Pakai sudo hanya kalau folder web belum bisa ditulis user ini
# (auto-deploy dari cron tidak bisa mengetik password sudo).
if [ -d "$WEB_ROOT" ] && [ -w "$WEB_ROOT" ]; then
  rsync -a --delete build/ "$WEB_ROOT/"
else
  sudo mkdir -p "$WEB_ROOT"
  sudo rsync -a --delete build/ "$WEB_ROOT/"
fi

pm2 startOrReload ecosystem.config.js
pm2 save

echo "✅ Deploy selesai."

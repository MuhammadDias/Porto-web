#!/usr/bin/env bash
# Build & deploy website ke VPS. Jalankan dari root repo setiap kali ada update:
#   bash deploy/deploy-app.sh
set -euo pipefail

cd "$(dirname "$0")/.."
WEB_ROOT="${WEB_ROOT:-/var/www/porto}"

[ -f .env ] || { echo "❌ .env belum ada. Lihat deploy/.env.vps.example"; exit 1; }

git pull --ff-only || echo "⚠️  git pull dilewati"
npm ci
npm run build

sudo mkdir -p "$WEB_ROOT"
sudo rsync -a --delete build/ "$WEB_ROOT/"

pm2 startOrReload ecosystem.config.js
pm2 save

echo "✅ Deploy selesai."

#!/usr/bin/env bash
# Pasang deploy dari Telegram (skill Hermes) + notifikasi Telegram. JANGAN pakai sudo.
#   bash deploy/install-auto-deploy.sh            # tanpa auto-cek (deploy lewat chat Hermes)
#   bash deploy/install-auto-deploy.sh --cron     # plus auto-deploy tiap 3 menit
set -euo pipefail

[ "$(id -u)" -ne 0 ] || { echo "❌ Jalankan TANPA sudo (sebagai user yang menjalankan pm2)."; exit 1; }

REPO="$(cd "$(dirname "$0")/.." && pwd)"
WEB_ROOT="${WEB_ROOT:-/var/www/porto}"
CONFIG="$HOME/.config/porto-deploy.env"

# 1. Folder web milik user ini, supaya deploy dari cron tidak butuh password sudo
sudo mkdir -p "$WEB_ROOT"
sudo chown -R "$(id -un):$(id -gn)" "$WEB_ROOT"

# 2. Konfigurasi Telegram (opsional)
mkdir -p "$(dirname "$CONFIG")"
if [ ! -f "$CONFIG" ]; then
  echo "Notifikasi Telegram (Enter saja untuk lewati):"
  read -rsp "  Bot token: " TOKEN; echo
  read -rp  "  Chat ID  : " CHAT
  printf 'TELEGRAM_BOT_TOKEN=%s\nTELEGRAM_CHAT_ID=%s\n' "$TOKEN" "$CHAT" > "$CONFIG"
  chmod 600 "$CONFIG"
fi

# 3. Cron (opsional)
mkdir -p "$HOME/.porto-deploy"
if [ "${1:-}" = "--cron" ]; then
  LINE="*/3 * * * * bash $REPO/deploy/auto-deploy.sh >> \$HOME/.porto-deploy/cron.log 2>&1"
  ( crontab -l 2>/dev/null | grep -v 'deploy/auto-deploy.sh' ; echo "$LINE" ) | crontab -
  echo "✅ Auto-deploy tiap 3 menit AKTIF (branch: $(git -C "$REPO" rev-parse --abbrev-ref HEAD))."
else
  ( crontab -l 2>/dev/null | grep -v 'deploy/auto-deploy.sh' ) | crontab - || true
  echo "ℹ️  Auto-deploy tiap 3 menit TIDAK aktif (deploy lewat chat Hermes / manual)."
fi

# 4. Skill Hermes
if [ -d "$HOME/.hermes" ]; then
  mkdir -p "$HOME/.hermes/skills"
  rm -rf "$HOME/.hermes/skills/porto-deploy"
  cp -r "$REPO/deploy/hermes/porto-deploy" "$HOME/.hermes/skills/"
  echo "✅ Skill Hermes 'porto-deploy' terpasang di ~/.hermes/skills/porto-deploy"
else
  echo "⚠️  ~/.hermes tidak ditemukan untuk user ini. Salin manual:"
  echo "    cp -r $REPO/deploy/hermes/porto-deploy <HOME_HERMES>/.hermes/skills/"
fi

# 5. Tes kirim Telegram
# shellcheck disable=SC1090
. "$CONFIG"
if [ -n "${TELEGRAM_BOT_TOKEN:-}" ] && [ -n "${TELEGRAM_CHAT_ID:-}" ]; then
  if curl -s -m 15 "https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage" \
       --data-urlencode "chat_id=${TELEGRAM_CHAT_ID}" \
       --data-urlencode "text=🔔 Deploy porto-web terhubung ke Telegram" | grep -q '"ok":true'; then
    echo "📨 Pesan tes terkirim ke Telegram."
  else
    echo "⚠️  Gagal kirim ke Telegram. Cek token/chat ID di $CONFIG"
  fi
fi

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

# 4. Deploy hook (untuk Hermes di sandbox Docker) + skill Hermes
if ! grep -q '^DEPLOY_HOOK_TOKEN=' "$CONFIG"; then
  echo "DEPLOY_HOOK_TOKEN=$(openssl rand -hex 24)" >> "$CONFIG"
fi
HOOK_TOKEN="$(grep '^DEPLOY_HOOK_TOKEN=' "$CONFIG" | cut -d= -f2-)"

# Izinkan container Docker (172.16.0.0/12) mengakses port 9876 kalau UFW aktif
if sudo ufw status 2>/dev/null | grep -q "Status: active"; then
  sudo ufw allow from 172.16.0.0/12 to any port 9876 proto tcp >/dev/null
fi

( cd "$REPO" && pm2 startOrReload ecosystem.config.js >/dev/null && pm2 save >/dev/null )
sleep 2
if curl -s -m 5 -H "Authorization: Bearer $HOOK_TOKEN" http://172.17.0.1:9876/url >/dev/null; then
  echo "✅ Deploy hook jalan di http://172.17.0.1:9876"
else
  echo "⚠️  Deploy hook belum merespons. Cek: pm2 logs porto-deploy-hook --lines 20 --nostream"
fi

if [ -d "$HOME/.hermes" ]; then
  mkdir -p "$HOME/.hermes/skills"
  rm -rf "$HOME/.hermes/skills/porto-deploy"
  cp -r "$REPO/deploy/hermes/porto-deploy" "$HOME/.hermes/skills/"
  sed -i "s|__DEPLOY_HOOK_TOKEN__|${HOOK_TOKEN}|g" "$HOME/.hermes/skills/porto-deploy/SKILL.md"
  chmod 600 "$HOME/.hermes/skills/porto-deploy/SKILL.md"
  echo "✅ Skill Hermes 'porto-deploy' terpasang di ~/.hermes/skills/porto-deploy"
else
  echo "⚠️  ~/.hermes tidak ditemukan untuk user ini; skill Hermes tidak dipasang."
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

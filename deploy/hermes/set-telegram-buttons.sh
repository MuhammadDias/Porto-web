#!/usr/bin/env bash
# Pasang tombol keyboard permanen di chat Telegram bot Hermes.
#   bash deploy/hermes/set-telegram-buttons.sh           # pasang tombol
#   bash deploy/hermes/set-telegram-buttons.sh --remove  # hapus tombol
# Token & chat ID dibaca dari ~/.config/porto-deploy.env
set -euo pipefail

CONFIG="${PORTO_DEPLOY_CONFIG:-$HOME/.config/porto-deploy.env}"
# shellcheck disable=SC1090
[ -f "$CONFIG" ] && . "$CONFIG"
: "${TELEGRAM_BOT_TOKEN:?TELEGRAM_BOT_TOKEN belum ada di $CONFIG}"
: "${TELEGRAM_CHAT_ID:?TELEGRAM_CHAT_ID belum ada di $CONFIG}"

if [ "${1:-}" = "--remove" ]; then
  TEXT="Tombol porto dihapus."
  MARKUP='{"remove_keyboard":true}'
else
  TEXT="🎛️ Tombol porto-web aktif.
🔍 Cek update  : ada commit baru di GitHub?
🚀 Deploy      : pull + build + deploy kode terbaru
📊 Status      : hasil deploy terakhir
🌐 Alamat web  : link website sekarang
💬 Chat biasa  : ketik saja seperti biasa"
  MARKUP='{"keyboard":[[{"text":"🔍 Cek update porto"},{"text":"🚀 Deploy porto"}],[{"text":"📊 Status deploy porto"},{"text":"🌐 Alamat web porto"}]],"resize_keyboard":true,"is_persistent":true,"input_field_placeholder":"Pilih tombol atau ketik pesan..."}'
fi

RES="$(curl -s -m 15 "https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage" \
  --data-urlencode "chat_id=${TELEGRAM_CHAT_ID}" \
  --data-urlencode "text=${TEXT}" \
  --data-urlencode "reply_markup=${MARKUP}")"

if echo "$RES" | grep -q '"ok":true'; then
  echo "✅ Selesai. Cek chat bot Hermes di Telegram."
else
  echo "❌ Gagal: $RES"
  exit 1
fi

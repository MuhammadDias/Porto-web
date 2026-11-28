#!/usr/bin/env bash
# Dijalankan oleh systemd (porto-tunnel.service).
# Membuka Cloudflare quick tunnel ke Nginx (port 80), mencatat URL-nya, lalu
# memperbarui SITE_URL / API_EXTERNAL_URL Supabase supaya link email reset password benar.
set -uo pipefail

SUPABASE_DIR="${SUPABASE_DIR:-/opt/supabase/docker}"
STATE=/var/lib/porto-tunnel
LOG="$STATE/cloudflared.log"
mkdir -p "$STATE"
: > "$LOG"
rm -f "$STATE/url"

cloudflared tunnel --no-autoupdate --url http://localhost:80 >>"$LOG" 2>&1 &
PID=$!
trap 'kill "$PID" 2>/dev/null' TERM INT

URL=""
for _ in $(seq 1 90); do
  URL="$(grep -oE 'https://[a-z0-9-]+\.trycloudflare\.com' "$LOG" | grep -v '^https://api\.' | head -1)"
  [ -n "$URL" ] && break
  kill -0 "$PID" 2>/dev/null || break
  sleep 1
done

if [ -n "$URL" ]; then
  echo "$URL" > "$STATE/url"
  echo "🌐 Tunnel URL: $URL"
  if [ -f "$SUPABASE_DIR/.env" ]; then
    sed -i \
      -e "s|^SITE_URL=.*|SITE_URL=${URL}|" \
      -e "s|^API_EXTERNAL_URL=.*|API_EXTERNAL_URL=${URL}|" \
      -e "s|^ADDITIONAL_REDIRECT_URLS=.*|ADDITIONAL_REDIRECT_URLS=${URL}/**|" \
      "$SUPABASE_DIR/.env"
    (cd "$SUPABASE_DIR" && docker compose up -d --no-deps auth) \
      || echo "⚠️  Gagal restart Supabase auth (link reset password mungkin pakai URL lama)"
  fi
else
  echo "❌ URL tunnel tidak ditemukan. Lihat $LOG"
fi

wait "$PID"

#!/usr/bin/env bash
# Auto-deploy: cek GitHub, kalau ada commit baru -> pull, build, deploy,
# lalu kirim kabar ke Telegram.
#
#   bash deploy/auto-deploy.sh                # deploy hanya kalau ada commit baru (mode cron)
#   bash deploy/auto-deploy.sh --check        # cek saja: ada update di GitHub atau tidak
#   bash deploy/auto-deploy.sh --force        # deploy sekarang (pull kode terbaru + build)
#   bash deploy/auto-deploy.sh --force --bg   # sama, tapi jalan di background (untuk Hermes);
#                                             # hasilnya dikirim ke Telegram
#
# Dipasang lewat: bash deploy/install-auto-deploy.sh
# Konfigurasi Telegram (opsional): ~/.config/porto-deploy.env
#   TELEGRAM_BOT_TOKEN=123456:ABC...
#   TELEGRAM_CHAT_ID=123456789
set -uo pipefail
export PATH="/usr/local/bin:/usr/bin:/bin:$PATH"

# Kalau dijalankan sebagai root (mis. oleh agent), jalankan ulang sebagai pemilik repo,
# supaya pm2/npm memakai user yang sama seperti biasanya.
if [ "$(id -u)" -eq 0 ]; then
  OWNER="$(stat -c %U "$(cd "$(dirname "$0")/.." && pwd)")"
  if [ "$OWNER" != "root" ]; then
    exec sudo -u "$OWNER" -H bash "$0" "$@"
  fi
fi

MODE="auto"; BG=0
for arg in "$@"; do
  case "$arg" in
    --check) MODE="check" ;;
    --force) MODE="force" ;;
    --bg)    BG=1 ;;
  esac
done

# Script ini ikut ter-update saat git pull. Supaya bash tidak membaca file yang
# berubah di tengah jalan, jalankan dari salinan.
if [ -z "${PORTO_DEPLOY_COPY:-}" ]; then
  REPO="$(cd "$(dirname "$0")/.." && pwd)"
  mkdir -p "$HOME/.porto-deploy"
  RUN="$HOME/.porto-deploy/run-$$.sh"
  cp "$0" "$RUN"
  trap 'rm -f "$RUN"' EXIT
  PORTO_DEPLOY_COPY=1 REPO="$REPO" bash "$RUN" "$@"
  exit $?
fi

CONFIG="${PORTO_DEPLOY_CONFIG:-$HOME/.config/porto-deploy.env}"
LOG_DIR="$HOME/.porto-deploy"
mkdir -p "$LOG_DIR"
# shellcheck disable=SC1090
[ -f "$CONFIG" ] && . "$CONFIG"

# Satu deploy dalam satu waktu
exec 9>"$LOG_DIR/lock"
if [ "$MODE" != "check" ]; then
  flock -n 9 || { echo "Deploy lain sedang jalan, dilewati."; exit 0; }
fi

notify() {
  [ -n "${TELEGRAM_BOT_TOKEN:-}" ] && [ -n "${TELEGRAM_CHAT_ID:-}" ] || return 0
  curl -s -m 15 "https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage" \
    --data-urlencode "chat_id=${TELEGRAM_CHAT_ID}" \
    --data-urlencode "text=$1" \
    --data-urlencode "disable_web_page_preview=true" >/dev/null || true
}

cd "$REPO" || exit 1
BRANCH="$(git rev-parse --abbrev-ref HEAD)"

if ! git fetch -q origin "$BRANCH"; then
  echo "$(date '+%F %T') ⚠️  git fetch gagal (internet/GitHub?)"
  exit 0
fi

LOCAL="$(git rev-parse HEAD)"
REMOTE="$(git rev-parse "origin/$BRANCH")"

if [ "$MODE" = "check" ]; then
  echo "Branch       : $BRANCH"
  echo "Versi di VPS : $(git log -1 --format='%h %s (%cr)' HEAD)"
  if [ "$LOCAL" = "$REMOTE" ]; then
    echo "Status       : SUDAH TERBARU, tidak ada update di GitHub."
  else
    echo "Status       : ADA UPDATE, $(git rev-list --count HEAD.."origin/$BRANCH") commit baru:"
    git log --format='  - %h %s (%an, %cr)' HEAD.."origin/$BRANCH" | head -20
  fi
  echo "Website      : $(cat /var/lib/porto-tunnel/url 2>/dev/null || echo '-')"
  exit 0
fi

if [ "$LOCAL" = "$REMOTE" ] && [ "$MODE" != "force" ]; then
  exit 0   # tidak ada update
fi

if [ "$BG" = "1" ]; then
  # Lepas ke background; lock dilepas dulu supaya proses anak bisa mengambilnya.
  flock -u 9; exec 9>&-
  sleep 0
  nohup setsid env PORTO_DEPLOY_COPY= bash "$REPO/deploy/auto-deploy.sh" --force \
    >>"$LOG_DIR/cron.log" 2>&1 < /dev/null &
  echo "Deploy dimulai di background (commit: $(git log -1 --format='%h %s' "origin/$BRANCH"))."
  echo "Hasilnya dikirim ke Telegram dalam 3-10 menit. Log: $LOG_DIR/cron.log"
  exit 0
fi

COMMIT_MSG="$(git log -1 --format='%h %s' "origin/$BRANCH")"
LOG="$LOG_DIR/deploy-$(date +%Y%m%d-%H%M%S).log"
echo "$(date '+%F %T') 🚀 Deploy $BRANCH: $COMMIT_MSG (log: $LOG)"
notify "🚀 Deploy dimulai
$COMMIT_MSG"

START=$(date +%s)
if git merge --ff-only -q "origin/$BRANCH" >"$LOG" 2>&1 \
   && SKIP_PULL=1 bash deploy/deploy-app.sh >>"$LOG" 2>&1; then
  DUR=$(( $(date +%s) - START ))
  URL="$(cat /var/lib/porto-tunnel/url 2>/dev/null || echo '-')"
  echo "$(date '+%F %T') ✅ Deploy berhasil (${DUR}s)"
  notify "✅ Deploy berhasil (${DUR} detik)
$COMMIT_MSG
🌐 $URL"
else
  echo "$(date '+%F %T') ❌ Deploy gagal, lihat $LOG"
  notify "❌ Deploy GAGAL, website lama tetap jalan.
$COMMIT_MSG

$(tail -n 15 "$LOG" | cut -c1-200)

Log: $LOG"
  exit 1
fi

# Simpan 20 log terakhir saja
ls -1t "$LOG_DIR"/deploy-*.log 2>/dev/null | tail -n +21 | xargs -r rm -f

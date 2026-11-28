#!/usr/bin/env bash
# Install Supabase self-hosted (Docker) di VPS.
#
# Pemakaian:
#   sudo bash deploy/supabase/setup-supabase.sh https://supabase.domainmu.com https://domainmu.com
#
#   arg 1 = URL publik Supabase (subdomain yang di-proxy Nginx ke port 8000)
#   arg 2 = URL website portfolio (dipakai untuk redirect email reset password)
#
# Aman dijalankan ulang: kalau .env sudah ada, secret TIDAK di-generate ulang.
set -euo pipefail

SUPABASE_PUBLIC_URL="${1:?Arg 1: URL publik Supabase, contoh https://supabase.domainmu.com}"
SITE_URL="${2:?Arg 2: URL website, contoh https://domainmu.com}"
INSTALL_DIR="${INSTALL_DIR:-/opt/supabase}"

need() { command -v "$1" >/dev/null 2>&1 || { echo "❌ '$1' belum terinstall. $2"; exit 1; }; }
need git    "apt install -y git"
need openssl "apt install -y openssl"

if ! command -v docker >/dev/null 2>&1; then
  echo "🐳 Docker belum ada, menginstall..."
  curl -fsSL https://get.docker.com | sh
fi

# Pastikan Docker daemon jalan (dan auto-start saat reboot)
if ! docker info >/dev/null 2>&1; then
  echo "🐳 Menyalakan Docker daemon..."
  systemctl enable --now docker || service docker start || true
  sleep 3
  docker info >/dev/null 2>&1 || {
    echo "❌ Docker daemon tidak bisa jalan. Cek: sudo systemctl status docker / sudo journalctl -u docker -n 50"
    exit 1
  }
fi

# 1. Ambil folder docker/ dari repo resmi Supabase (sparse checkout, biar ringan)
if [ ! -f "$INSTALL_DIR/docker/docker-compose.yml" ]; then
  echo "📥 Download Supabase docker config ke $INSTALL_DIR ..."
  tmp="$(mktemp -d)"
  git clone --depth 1 --filter=blob:none --sparse https://github.com/supabase/supabase "$tmp/supabase"
  git -C "$tmp/supabase" sparse-checkout set docker
  mkdir -p "$INSTALL_DIR"
  cp -r "$tmp/supabase/docker" "$INSTALL_DIR/"
  rm -rf "$tmp"
fi

cd "$INSTALL_DIR/docker"

set_env() {
  local key="$1" val="$2"
  if grep -q "^${key}=" .env; then
    sed -i "s|^${key}=.*|${key}=${val}|" .env
  else
    echo "${key}=${val}" >> .env
  fi
}

# 2. Generate secret (hanya sekali) pakai script resmi Supabase
if [ -f .env ]; then
  echo "ℹ️  $INSTALL_DIR/docker/.env sudah ada, secret tidak diubah."
else
  echo "🔐 Generate secret baru..."
  cp .env.example .env
  sh ./utils/generate-keys.sh --update-env >/dev/null
  rm -f .env.old
  set_env DASHBOARD_USERNAME "admin"
  set_env POOLER_TENANT_ID "porto"
  chmod 600 .env
fi

# 3. URL & auth config (selalu di-update sesuai argumen)
set_env SUPABASE_PUBLIC_URL "$SUPABASE_PUBLIC_URL"
set_env API_EXTERNAL_URL "$SUPABASE_PUBLIC_URL"
set_env SITE_URL "$SITE_URL"
set_env ADDITIONAL_REDIRECT_URLS "${SITE_URL}/**"
# Website ini cuma punya 1 akun admin, jadi pendaftaran user baru dimatikan.
set_env DISABLE_SIGNUP "true"

# 4. Bind semua port Docker ke 127.0.0.1 saja.
#    (Docker melewati UFW, jadi tanpa ini Postgres/Kong bisa diakses dari internet.)
sed -i -E 's#^(\s*-\s*)("?)(\$\{[^ "]*\}:[0-9]+)#\1\2127.0.0.1:\3#' docker-compose.yml

# 5. Jalankan
docker compose pull
docker compose up -d

echo
echo "✅ Supabase jalan di http://127.0.0.1:8000 (publik lewat Nginx: $SUPABASE_PUBLIC_URL)"
echo "   Semua secret ada di: $INSTALL_DIR/docker/.env"
echo
grep -E '^(ANON_KEY|DASHBOARD_USERNAME|DASHBOARD_PASSWORD)=' .env
echo
echo "➡️  Langkah berikut: isi SMTP_* di .env (untuk email reset password), lalu:"
echo "    cd $INSTALL_DIR/docker && docker compose up -d"

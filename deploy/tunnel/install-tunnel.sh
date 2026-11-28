#!/usr/bin/env bash
# Install Cloudflare quick tunnel (tanpa domain, tanpa akun) sebagai service.
#   sudo bash deploy/tunnel/install-tunnel.sh
# Lihat URL kapan saja:  cat /var/lib/porto-tunnel/url
set -euo pipefail

REPO="$(cd "$(dirname "$0")/../.." && pwd)"

if ! command -v cloudflared >/dev/null 2>&1; then
  echo "📥 Install cloudflared..."
  ARCH="$(dpkg --print-architecture)"   # amd64 / arm64
  curl -fsSL -o /tmp/cloudflared.deb \
    "https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-${ARCH}.deb"
  dpkg -i /tmp/cloudflared.deb
  rm -f /tmp/cloudflared.deb
fi

sed "s|__REPO__|${REPO}|" "$REPO/deploy/tunnel/porto-tunnel.service" > /etc/systemd/system/porto-tunnel.service
systemctl daemon-reload
systemctl enable porto-tunnel
systemctl restart porto-tunnel

echo "⏳ Menunggu URL tunnel..."
for _ in $(seq 1 90); do
  [ -s /var/lib/porto-tunnel/url ] && break
  sleep 1
done

if [ -s /var/lib/porto-tunnel/url ]; then
  echo
  echo "✅ Website bisa diakses di: $(cat /var/lib/porto-tunnel/url)"
  echo "   (URL ini berubah kalau service/VPS restart. Cek lagi: cat /var/lib/porto-tunnel/url)"
else
  echo "❌ Belum dapat URL. Cek: sudo journalctl -u porto-tunnel -n 50 --no-pager"
  exit 1
fi

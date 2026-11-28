# Deploy tanpa domain: Cloudflare quick tunnel

Untuk server yang **tidak punya IP publik** (di belakang NAT/router) dan **belum punya domain**.
Website dan Supabase jalan di satu alamat `https://xxxx.trycloudflare.com` (sudah HTTPS).

Keterbatasan quick tunnel:
- **URL berubah setiap tunnel/VPS restart.** Website tetap jalan karena URL Supabase
  diambil otomatis dari alamat yang dibuka, dan URL gambar disimpan relatif. Tapi link
  yang sudah kamu sebar (CV, LinkedIn) harus diganti. Cek URL terbaru dengan
  `cat /var/lib/porto-tunnel/url`.
- Tidak ada jaminan uptime dari Cloudflare (untuk tes atau pemakaian ringan).
- Nanti kalau sudah punya domain, ganti ke *named tunnel* atau ikuti README.md biasa.

Semua perintah dijalankan di VPS, dari folder `/var/www/porto-web`.

## 1. Docker + update repo
```bash
sudo systemctl enable --now docker
cd /var/www/porto-web && git pull
```

## 2. Supabase
URL di sini cuma sementara; nanti script tunnel menggantinya otomatis.
```bash
sudo bash deploy/supabase/setup-supabase.sh http://localhost:8000 http://localhost
cd /opt/supabase/docker && sudo docker compose ps     # tunggu semua "healthy"
cd /var/www/porto-web
```

## 3. Nginx (website + Supabase di satu alamat)
```bash
sudo cp deploy/nginx/porto-ip.conf /etc/nginx/sites-available/porto
sudo ln -sf /etc/nginx/sites-available/porto /etc/nginx/sites-enabled/porto
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t && sudo systemctl reload nginx
```

## 4. Pindahkan database
Connection string: dashboard Supabase cloud → **Connect** → **Session pooler**.
```bash
OLD_DB_URL='postgresql://postgres.foxaytqwoinxlukzbdfx:PASSWORD@aws-...pooler.supabase.com:5432/postgres' \
  bash deploy/scripts/migrate-db.sh
```

## 5. Pindahkan gambar
service_role key: dashboard cloud → **Project Settings → API Keys**.
```bash
OLD_SUPABASE_URL=https://foxaytqwoinxlukzbdfx.supabase.co \
OLD_SERVICE_ROLE_KEY='service_role key cloud' \
NEW_SUPABASE_URL=http://127.0.0.1:8000 \
NEW_SERVICE_ROLE_KEY="$(sudo grep '^SERVICE_ROLE_KEY=' /opt/supabase/docker/.env | cut -d= -f2-)" \
  node deploy/scripts/migrate-storage.mjs
```

## 6. Ubah URL gambar di database jadi relatif
`new=` sengaja dikosongkan, supaya `https://foxaytqwoinxlukzbdfx.supabase.co/storage/v1/...`
jadi `/storage/v1/...`.
```bash
PGPW="$(sudo grep '^POSTGRES_PASSWORD=' /opt/supabase/docker/.env | cut -d= -f2-)"
docker exec -i -e PGPASSWORD="$PGPW" supabase-db psql -h localhost -U supabase_admin -d postgres \
  -v old=https://foxaytqwoinxlukzbdfx.supabase.co -v new= \
  -f - < deploy/scripts/rewrite-urls.sql
```

## 7. Deploy website
```bash
sudo grep '^ANON_KEY=' /opt/supabase/docker/.env      # salin nilainya
cp deploy/.env.vps.example .env && nano .env
#   REACT_APP_SUPABASE_URL=          <- BIARKAN KOSONG
#   REACT_APP_SUPABASE_ANON_KEY=<ANON_KEY di atas>
#   HF_API_KEY=<token HuggingFace>
bash deploy/deploy-app.sh
pm2 startup        # jalankan perintah yang ditampilkan
```
Tes dari server: `curl -I http://localhost` harus `200 OK`.

## 8. Nyalakan tunnel
```bash
sudo bash deploy/tunnel/install-tunnel.sh
```
Di akhir muncul `✅ Website bisa diakses di: https://xxxx.trycloudflare.com`.
Tunnel otomatis jalan lagi kalau VPS reboot (dengan URL baru).

| Perlu | Perintah |
|---|---|
| Lihat URL sekarang | `cat /var/lib/porto-tunnel/url` |
| Restart tunnel (dapat URL baru) | `sudo systemctl restart porto-tunnel` |
| Log tunnel | `sudo journalctl -u porto-tunnel -n 50 --no-pager` |

## Deploy lewat chat Telegram (Hermes) + notifikasi

```bash
cd /var/www/porto-web && bash deploy/install-auto-deploy.sh          # TANPA sudo
# atau, kalau mau juga otomatis tiap 3 menit:
bash deploy/install-auto-deploy.sh --cron
```
Ini memasang "pintu deploy" (`deploy/hook/deploy-hook.js`, PM2 `porto-deploy-hook`) di
`http://172.17.0.1:9876` (hanya untuk container Docker, pakai token) dan skill Hermes
`porto-deploy`, supaya Hermes yang terminalnya di sandbox Docker tetap bisa cek/deploy. Setelah itu chat Hermes di Telegram:
- "cek update porto" -> Hermes cek apakah ada commit baru di GitHub
- "deploy porto"     -> pull + build + deploy di background, hasilnya dikirim ke Telegram

| Perlu | Perintah |
|---|---|
| Cek update | `bash deploy/auto-deploy.sh --check` |
| Deploy sekarang | `bash deploy/auto-deploy.sh --force` |
| Riwayat deploy | `tail -n 20 ~/.porto-deploy/cron.log` |
| Ubah token/chat Telegram | `nano ~/.config/porto-deploy.env` |

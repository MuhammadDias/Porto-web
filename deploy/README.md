# Pindah dari Vercel + Supabase Cloud ke VPS

Setelah semua langkah selesai, semuanya jalan di 1 VPS:

```
                    ┌──────────────── VPS ────────────────────────────┐
domainmu.com ──────▶│ Nginx ─▶ /var/www/porto (hasil build React)     │
                    │       └▶ /api/*  ─▶ server.js (PM2, port 5000)  │
supabase.domainmu ─▶│ Nginx ─▶ Supabase Docker (Kong, port 8000)      │
                    │            ├ Postgres 17 (database + auth)      │
                    │            └ Storage (gambar project/avatar)    │
                    └─────────────────────────────────────────────────┘
```

Data yang dipindah dari project cloud `web-porto`: 9 tabel public, 1 akun admin
(password tetap sama), 4 bucket storage (±11 MB).

---

> **Belum punya domain?** Semua bisa jalan di `http://IP_VPS`. Bedanya:
> - Langkah 3: `sudo bash deploy/supabase/setup-supabase.sh http://IP_VPS http://IP_VPS`
> - Langkah 4: pakai `deploy/nginx/porto-ip.conf`, dan **tanpa certbot**
> - Langkah 7: `-v new=http://IP_VPS`
> - Langkah 8: di `.env` isi `REACT_APP_SUPABASE_URL=http://IP_VPS`
>
> Catatan: tanpa HTTPS, password admin dikirim tanpa enkripsi. Ini oke untuk sementara,
> tapi sebaiknya segera pakai domain. Nanti cukup jalankan ulang langkah 3, 4, 7 dan 8
> dengan domain barunya.

## 0. Persiapan

- **VPS**: Ubuntu 22.04/24.04, minimal **2 GB RAM + 2 GB swap** (4 GB lebih nyaman).
- **Domain**: buat 2 DNS record `A` ke IP VPS:
  - `domainmu.com` (dan `www`)
  - `supabase.domainmu.com`
- Dari dashboard Supabase cloud, catat:
  - **Connection string** → tombol *Connect* → *Session pooler*
    (`postgresql://postgres.foxaytqwoinxlukzbdfx:[PASSWORD]@aws-...pooler.supabase.com:5432/postgres`)
  - **service_role key** → *Project Settings → API Keys*
- Kalau project cloud sedang *paused*, aktifkan dulu (*Restore*).

## 1. Install software dasar

```bash
sudo apt update && sudo apt install -y git nginx certbot python3-certbot-nginx rsync openssl
# Node.js 22
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash - && sudo apt install -y nodejs
sudo npm i -g pm2
# Docker
curl -fsSL https://get.docker.com | sudo sh && sudo usermod -aG docker $USER   # lalu logout/login
# Firewall
sudo ufw allow OpenSSH && sudo ufw allow 'Nginx Full' && sudo ufw enable
```

Kalau RAM cuma 2 GB, tambahkan swap:
```bash
sudo fallocate -l 2G /swapfile && sudo chmod 600 /swapfile && sudo mkswap /swapfile && sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
```

## 2. Clone repo

```bash
sudo mkdir -p /var/www && sudo chown $USER /var/www
git clone https://github.com/MuhammadDias/Porto-web.git /var/www/porto-web
cd /var/www/porto-web
npm ci
```

## 3. Install Supabase self-hosted

```bash
sudo bash deploy/supabase/setup-supabase.sh https://supabase.domainmu.com https://domainmu.com
```

Script ini:
- download config Docker resmi Supabase ke `/opt/supabase/docker`
- generate semua password/secret/JWT key baru (disimpan di `/opt/supabase/docker/.env`)
- mematikan pendaftaran user baru (website ini cuma butuh 1 admin)
- mengunci semua port Docker ke `127.0.0.1` (Postgres tidak bisa diakses dari internet)
- menjalankan semua container

Cek: `cd /opt/supabase/docker && docker compose ps` → semua harus `healthy`.

### Email (untuk fitur lupa password)
Edit `/opt/supabase/docker/.env`, contoh pakai Gmail (buat *App Password* di akun Google):
```
SMTP_ADMIN_EMAIL=emailmu@gmail.com
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=emailmu@gmail.com
SMTP_PASS=app-password-16-huruf
SMTP_SENDER_NAME=Portfolio
```
Lalu `cd /opt/supabase/docker && docker compose up -d`.

## 4. Nginx + SSL

```bash
sudo cp deploy/nginx/porto.conf /etc/nginx/sites-available/porto
sudo sed -i 's/DOMAINMU.COM/domainmu.com/g' /etc/nginx/sites-available/porto
sudo ln -s /etc/nginx/sites-available/porto /etc/nginx/sites-enabled/
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d domainmu.com -d www.domainmu.com -d supabase.domainmu.com
```

Kalau DNS domain utama masih ke Vercel, jalankan certbot untuk `supabase.domainmu.com`
dulu, dan domain utama nanti di langkah 9.

## 5. Pindahkan database

```bash
cd /var/www/porto-web
OLD_DB_URL='postgresql://postgres.foxaytqwoinxlukzbdfx:PASSWORD@aws-...pooler.supabase.com:5432/postgres' \
  bash deploy/scripts/migrate-db.sh
```

Ini memindahkan schema, RLS policy, data semua tabel, akun admin (tabel `auth.users`),
dan daftar bucket. Restore jalan dalam 1 transaksi, jadi kalau gagal tidak ada data
setengah jadi. File dump disimpan di `~/supabase-dump-*` sebagai backup.

## 6. Pindahkan file Storage (gambar)

```bash
cd /var/www/porto-web
OLD_SUPABASE_URL=https://foxaytqwoinxlukzbdfx.supabase.co \
OLD_SERVICE_ROLE_KEY='service_role key dari dashboard cloud' \
NEW_SUPABASE_URL=http://127.0.0.1:8000 \
NEW_SERVICE_ROLE_KEY="$(sudo grep '^SERVICE_ROLE_KEY=' /opt/supabase/docker/.env | cut -d= -f2-)" \
  node deploy/scripts/migrate-storage.mjs
```

## 7. Ganti URL gambar di database

Kolom seperti `projects.image_url` dan `profiles.avatar_url` masih menyimpan URL
`https://foxaytqwoinxlukzbdfx.supabase.co/...`. Ganti ke URL baru:

```bash
PGPW="$(sudo grep '^POSTGRES_PASSWORD=' /opt/supabase/docker/.env | cut -d= -f2-)"
docker exec -i -e PGPASSWORD="$PGPW" supabase-db \
  psql -h localhost -U supabase_admin -d postgres \
  -v old=https://foxaytqwoinxlukzbdfx.supabase.co \
  -v new=https://supabase.domainmu.com \
  -f - < deploy/scripts/rewrite-urls.sql
```

## 8. Deploy website

```bash
cd /var/www/porto-web
cp deploy/.env.vps.example .env
nano .env      # isi REACT_APP_SUPABASE_URL, REACT_APP_SUPABASE_ANON_KEY (dari /opt/supabase/docker/.env), HF_API_KEY
bash deploy/deploy-app.sh
pm2 startup    # jalankan perintah yang dia tampilkan, supaya PM2 auto-start saat reboot
```

Update berikutnya cukup: `cd /var/www/porto-web && bash deploy/deploy-app.sh`.

## 9. Tes, lalu pindahkan domain

1. Buka website: project, skill, dan gambar muncul?
2. Login admin di `/admin` pakai **password lama**.
3. Tambah/edit project dan upload gambar.
4. Tombol generate description (AI).
5. Lupa password → email masuk → link mengarah ke domainmu.

Kalau semua beres:
- Arahkan DNS domain utama ke VPS (kalau belum), jalankan certbot untuk domain itu.
- Hapus domain dari project Vercel, atau hapus project Vercel-nya.
- **Biarkan Supabase cloud hidup 1–2 minggu** sebagai cadangan, baru di-pause/hapus.

## 10. Backup otomatis

```bash
sudo crontab -e
# tambahkan:
30 3 * * * bash /var/www/porto-web/deploy/scripts/backup-db.sh >> /var/log/porto-backup.log 2>&1
```
Backup (database + file gambar) disimpan 14 hari di `/var/backups/supabase`.
Sebaiknya salin juga sesekali ke luar VPS (Google Drive, laptop, dll).

---

## Buka Supabase Studio (dashboard)

Studio sengaja tidak dibuka ke internet. Akses lewat SSH tunnel dari laptop:
```bash
ssh -L 8000:127.0.0.1:8000 user@ip-vps
```
Lalu buka http://localhost:8000. Login pakai `DASHBOARD_USERNAME` / `DASHBOARD_PASSWORD`
dari `/opt/supabase/docker/.env`.

## Troubleshooting

| Masalah | Cek |
|---|---|
| Container tidak healthy | `cd /opt/supabase/docker && docker compose logs -f <nama-service>` |
| Website blank / error Supabase env | `.env` belum diisi atau belum build ulang (`bash deploy/deploy-app.sh`) |
| Gambar 404 | Langkah 6 dan 7 sudah dijalankan? |
| AI description error | `pm2 logs porto-api`, cek `HF_API_KEY` di `.env` |
| Email reset tidak terkirim | `docker compose logs auth`, cek SMTP_* |
| `migrate-db.sh` gagal koneksi | Pakai connection string **Session pooler**, bukan direct (direct cuma IPv6) |

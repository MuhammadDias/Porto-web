# Deploy ke server sendiri (VPS Ubuntu)

Satu proses Node (`server.js`) menyajikan hasil build React **dan** endpoint `/api/generate-description`. Nginx di depannya menangani domain dan HTTPS.

## 1. Siapkan server (sekali saja)

```bash
sudo apt update && sudo apt install -y nginx git
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs
sudo npm i -g pm2
```

## 2. Ambil kode dan build

```bash
git clone <repo-url> /var/www/porto-web
cd /var/www/porto-web
cp .env.example .env     # isi Supabase + OpenRouter
npm ci
npm run build            # variabel REACT_APP_* ikut ter-bake ke build
```

## 3. Jalankan dengan PM2

```bash
pm2 start ecosystem.config.js
pm2 save && pm2 startup  # supaya hidup lagi setelah reboot
curl http://127.0.0.1:5000/api/health   # -> {"ok":true}
```

## 4. Nginx + HTTPS

Salin `deploy/nginx.conf.example` ke `/etc/nginx/sites-available/porto-web`, ganti domainnya, aktifkan, lalu:

```bash
sudo certbot --nginx -d your-domain.com
```

Arahkan DNS domain (A record) ke IP server.

## 5. Supabase

Di **Authentication → URL Configuration**, set *Site URL* ke `https://your-domain.com` dan tambahkan `https://your-domain.com/admin/reset-password` ke *Redirect URLs*.

## Update berikutnya

```bash
cd /var/www/porto-web && git pull && npm ci && npm run build && pm2 restart porto-web
```

## Catatan

- Endpoint AI hanya bisa dipakai admin yang sedang login (token Supabase dicek di server) dan dibatasi 20 request / 10 menit per IP. Isi `ADMIN_EMAILS` untuk membatasi ke email tertentu.
- Server di rumah tanpa IP publik: ganti langkah 4 dengan Cloudflare Tunnel (`cloudflared tunnel --url http://127.0.0.1:5000`).

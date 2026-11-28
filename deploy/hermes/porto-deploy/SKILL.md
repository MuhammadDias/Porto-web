---
name: porto-deploy
description: Cek update dan deploy website portfolio (porto-web) di VPS ini dari GitHub. Pakai saat user minta "cek update porto", "ada update web?", "deploy porto", "update web porto", "status web porto", atau "alamat web porto".
---

# Porto-web: cek update & deploy

Website portfolio berjalan di VPS ini dari repo `/var/www/porto-web`.
Semua perintah di bawah sudah aman dijalankan apa adanya (sebagai user biasa maupun root).

## Cek apakah ada update di GitHub
```bash
bash /var/www/porto-web/deploy/auto-deploy.sh --check
```
Laporkan ke user: versi yang jalan di VPS, apakah ada commit baru (beserta daftarnya),
dan alamat website.

## Deploy kode terbaru
Hanya jalankan kalau user jelas meminta deploy/update web porto.
```bash
bash /var/www/porto-web/deploy/auto-deploy.sh --force --bg
```
- Perintah ini langsung selesai; deploy (pull + build, 3-10 menit) jalan di background.
- Hasil (berhasil/gagal) dikirim otomatis ke Telegram oleh script, jadi cukup bilang
  ke user bahwa deploy sudah dimulai. Jangan menunggu atau menjalankan ulang.
- Kalau output "Deploy lain sedang jalan", beri tahu user dan jangan mengulang.

## Lihat hasil deploy terakhir
```bash
tail -n 5 ~/.porto-deploy/cron.log 2>/dev/null || sudo -u "$(stat -c %U /var/www/porto-web)" tail -n 5 "$(getent passwd "$(stat -c %U /var/www/porto-web)" | cut -d: -f6)/.porto-deploy/cron.log"
```

## Alamat website saat ini
```bash
cat /var/lib/porto-tunnel/url
```

## Aturan
- Jangan mengedit file di `/var/www/porto-web`, jangan `git reset`/`git push`, dan jangan
  menjalankan perintah lain di repo itu selain yang tertulis di sini.
- Kalau deploy gagal, kirim ringkasan error dari log ke user; jangan mencoba memperbaiki kode sendiri.

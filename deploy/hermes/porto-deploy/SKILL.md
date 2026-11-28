---
name: porto-deploy
description: Cek update dan deploy website portfolio (porto-web) di VPS ini dari GitHub. Pakai saat user menekan tombol "🔍 Cek update porto", "🚀 Deploy porto", "📊 Status deploy porto", "🌐 Alamat web porto", atau minta hal serupa ("ada update web?", "update web porto").
---

# Porto-web: cek update & deploy

User punya tombol Telegram yang mengirim teks persis berikut. Langsung jalankan perintahnya
tanpa bertanya ulang, lalu balas singkat:

| Pesan user | Bagian yang dijalankan |
|---|---|
| 🔍 Cek update porto | "Cek apakah ada update di GitHub" |
| 🚀 Deploy porto | "Deploy kode terbaru" |
| 📊 Status deploy porto | "Lihat hasil deploy terakhir" |
| 🌐 Alamat web porto | "Alamat website saat ini" |

Website portfolio berjalan di VPS ini dari repo `/var/www/porto-web`.
Semua perintah di bawah sudah aman dijalankan apa adanya (sebagai user biasa maupun root).

## Cek apakah ada update di GitHub
```bash
bash /var/www/porto-web/deploy/auto-deploy.sh --check
```
Laporkan ke user: versi yang jalan di VPS, apakah ada commit baru (beserta daftarnya),
dan alamat website.

## Deploy kode terbaru
Jalankan kalau user menekan "🚀 Deploy porto" atau jelas meminta deploy/update web porto.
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

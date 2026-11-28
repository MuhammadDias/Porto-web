---
name: porto-deploy
description: Cek update dan deploy website portfolio (porto-web) di VPS lewat deploy hook HTTP. Pakai saat user menekan tombol "🔍 Cek update porto", "🚀 Deploy porto", "📊 Status deploy porto", "🌐 Alamat web porto", atau minta hal serupa ("ada update web?", "update web porto").
---

# Porto-web: cek update & deploy

Website portfolio jalan di host VPS, bukan di sandbox terminal ini. Jangan mencari folder
`/var/www/porto-web` di sandbox; semua aksi dilakukan lewat deploy hook HTTP di host:

- Alamat : `http://172.17.0.1:9876`
- Token  : `__DEPLOY_HOOK_TOKEN__`

User punya tombol Telegram yang mengirim teks persis berikut. Langsung jalankan perintahnya
tanpa bertanya ulang, lalu teruskan hasilnya ke user dengan singkat (bahasa Indonesia):

| Pesan user | Perintah |
|---|---|
| 🔍 Cek update porto | `curl -s -m 60 -H "Authorization: Bearer __DEPLOY_HOOK_TOKEN__" http://172.17.0.1:9876/check` |
| 🚀 Deploy porto | `curl -s -m 60 -X POST -H "Authorization: Bearer __DEPLOY_HOOK_TOKEN__" http://172.17.0.1:9876/deploy` |
| 📊 Status deploy porto | `curl -s -m 20 -H "Authorization: Bearer __DEPLOY_HOOK_TOKEN__" http://172.17.0.1:9876/status` |
| 🌐 Alamat web porto | `curl -s -m 20 -H "Authorization: Bearer __DEPLOY_HOOK_TOKEN__" http://172.17.0.1:9876/url` |

Kalau `curl` tidak ada di sandbox, pakai Python, contoh untuk /check:
```bash
python3 -c "import urllib.request as u;r=u.Request('http://172.17.0.1:9876/check',headers={'Authorization':'Bearer __DEPLOY_HOOK_TOKEN__'});print(u.urlopen(r,timeout=60).read().decode())"
```
(untuk /deploy tambahkan `method='POST'` di `u.Request`).

## Catatan
- Deploy (pull + build, 3-10 menit) jalan di background. Hasil berhasil/gagal dikirim otomatis
  ke Telegram oleh server, jadi cukup bilang deploy sudah dimulai. Jangan menunggu atau mengulang.
- Kalau balasan "Deploy lain sedang jalan", beri tahu user dan jangan mengulang.
- Kalau koneksi ke 172.17.0.1:9876 gagal, laporkan error-nya apa adanya; jangan menebak status.
- Jangan pernah menampilkan token ini ke user atau ke tempat lain.

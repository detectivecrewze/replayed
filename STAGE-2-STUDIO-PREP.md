# Stage 2 — Studio Editor

**Status 5 Desember 2026:** Studio customer memiliki enam langkah, draft lokal untuk demo, Magic Studio Link untuk draft privat, upload media ke R2, autosave ke KV, preview Gift Pages, dan publish snapshot publik. Worker dan KV Us, Replayed terpisah dari gift lain; R2 memakai prefix `us-replayed/` pada bucket media bersama. Admin Editor dan checkout belum dihubungkan.

## Alur customer

| Langkah | Yang diisi |
| --- | --- |
| 1. About Us | Couple/Crush, dua nama, tanggal jadian atau awal dekat, sampul, password opsional. Hari dan menit bersama dihitung sampai waktu sekarang. |
| 2. Moments & Places | Galeri, tempat favorit, daftar tempat, hingga tiga Greatest Hits, Our Timeline opsional, foto favorit. Foto bisa dipilih dari galeri atau diunggah langsung di section. |
| 3. Story Details | Kalimat khas, hal kecil, vibe, dan pesan akhir maksimal 55 kata. |
| 4. Video & Music | Hingga tiga MP4, masing-masing 15 detik dan 20 MB, serta playlist dari katalog `music.json` atau musik sendiri. |
| 5. Review | Toggle untuk setiap scene, simpan, preview penuh, dan publish ketika Studio dibuka dari Magic Studio Link. |
| 6. Finish | Preview dari opening dan kartu PNG 4:5 dengan foto sampul, QR, nama, serta link gift. Setelah publish, customer bisa unduh kartu, salin link, atau buka gift. |

Pada desktop, preview telepon tetap terlihat di kanan ketika form digulir. Pada ponsel, tombol **Lihat hasil** membuka preview section yang sedang diedit. Menghapus foto, tempat, momen, video, atau lagu meminta konfirmasi. Mematikan scene tidak menghapus isinya. Tanggal Greatest Hits tidak diminta; Our Timeline memakai teks waktu opsional seperti `April 2024`.

## Akses dan publikasi

Demo Studio di `/studio` menyimpan draft di IndexedDB dan tidak bisa menerbitkan gift. Admin dapat membuat Magic Studio Link melalui dashboard. Tautan tersebut membuka draft privat, menyimpan media ke R2, dan mengizinkan publish. Token edit tetap berada pada bagian `#edit=` di alamat Studio sehingga link lengkap dapat disalin dan refresh tetap membuka draft yang sama. Dashboard dapat membuat link customer tambahan untuk gift yang sudah ada tanpa mematikan link sebelumnya. **Buka Studio** membuat link admin yang berlaku 30 hari. Token Studio disimpan sebagai hash di KV dan tidak masuk ke URL gift penerima. Gift penerima hanya membaca snapshot `public:` yang sudah diterbitkan.

Worker mengembalikan link gift di `SITE_ORIGIN`, sekarang `https://us.for-you-always.my.id`. Vercel route `/auto-...` dan gift lama `/replay-...` menampilkan metadata nama penerima dan foto sampul untuk WhatsApp, lalu membuka Gift Pages dengan snapshot publik. Studio customer memakai `/studio#edit=...` tanpa `.html`.

## Batas tahap ini

Dashboard Admin tersedia untuk membuat dan melihat gift serta membuka Studio; storefront dan DOKU belum terhubung. Jangan mengirim link demo lokal sebagai gift customer. Video contoh di fixture boleh lebih panjang dari batas upload customer; batas 15 detik berlaku untuk upload baru.

Jalankan `npm run check`, `npm run build`, dan tes browser opsional di `tests/studio-review.mjs`. `tests/publish.test.mjs` memeriksa token, upload, publish, dan metadata. `dev/worker-smoke.mjs` serta `dev/remote-studio-review.mjs` memeriksa Worker terisolasi dan alur Studio jarak jauh.

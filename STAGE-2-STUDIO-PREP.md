# Stage 2 — Persiapan Studio Editor

**Status 5 Desember 2026:** prototipe visual lima langkah, toggle scene, upload media untuk preview, draft lokal IndexedDB, live preview kontekstual di desktop, pop-up contoh per section di ponsel, dan preview penuh sudah dibuat di `studio.html`. Worker, KV, R2, Magic Studio Link, dan publish masih tahap berikutnya; prototipe ini belum menghasilkan link publik.

**Urutan produk:** Gift Pages → Studio Editor customer → Admin Editor. Admin Editor memakai form, validasi, dan preview Studio yang sama untuk layanan terima jadi; Admin dibuat setelah alur self edit stabil.

## Hasil yang harus terasa oleh customer

- Customer bisa menyelesaikan gift dari ponsel dalam sekitar 5–8 menit tanpa harus memahami 17 scene satu per satu.
- Form memakai lima langkah ringkas. Pilihan contoh dan template lokal mempercepat penulisan; semua teks tetap bisa diedit.
- Setiap scene punya toggle sendiri di dekat field yang mengisinya. Mematikan scene menyembunyikannya dari preview tanpa menghapus isi form.
- Desktop menampilkan form dan preview portrait berdampingan. Mobile menyediakan tombol **Lihat Gift** dan langkah terakhir **Preview Seluruh Gift**, dari opening sampai ending, seperti penerima akan melihatnya.
- Password bersifat pilihan. Demo saat ini langsung membuka gift; jika customer mengaktifkan password, Studio meminta password dan hint.

## Lima langkah Studio

| Langkah | Input utama | Scene yang dipengaruhi |
| --- | --- | --- |
| 1. About Us | Couple/Crush, nama pengirim dan penerima, tahun, tanggal mulai, foto cover, password opsional | Opening, intro, year, person, summary, outro |
| 2. Moments & Places | Foto galeri, Favorite Place, Top Places 1–5, hingga tiga Top Moments, Favorite Photo | gallery, place, topPlaces, moments, galleryTwo, photo, timeline |
| 3. Story Details | Kalimat khas, tiga hal kecil, vibe hubungan, pesan akhir, pilihan template tulisan | phrase, littleThings, message, summary |
| 4. Music & Video | Playlist musik bawaan atau upload, hingga tiga video MP4 beserta judul dan caption | soundtrack, video, summary |
| 5. Preview & Publish | Daftar semua toggle, preview gift penuh, perbaikan field yang belum lengkap, publish dan salin link | Seluruh 17 scene aktif |

Summary menghitung hari dan menit otomatis dari tanggal mulai hingga tanggal gift. Timeline mengambil urutan tanggal Top Moments. Foto galeri dapat dipakai ulang untuk Favorite Place, Top Places, dan Favorite Photo. Lagu pertama menjadi **Our Song** pada summary. Top Places tetap terpisah dari Favorite Place; customer boleh memakai salah satunya saja.

## Urutan implementasi Stage 2

1. **Visual Studio lokal.** Buat lima langkah, kartu input, toggle scene, contoh isi, dan layout mobile/desktop dengan fixture Couple dan Crush. Ini menjadi tahap review visual pertama.
2. **Preview yang stabil.** Pakai renderer Gift Pages saat ini. Mengubah field memperbarui preview tanpa kembali ke opening, menghapus posisi scroll, atau menggandakan audio/video. Langkah terakhir membuka gift penuh dari awal.
3. **Kontrak data dan validasi.** Sesuaikan field Studio dengan `model.js`, `sectionCopy`, `enabledScenes`, dan `schemaVersion`. Validasi hanya field untuk scene aktif; minimal satu content scene harus aktif. Rilis pertama menampilkan maksimal tiga Top Moments, sesuai renderer saat ini.
4. **Media dan penyimpanan.** Setelah UI disetujui, hubungkan upload foto, poster, MP4 H.264/AAC maksimal tiga klip × 15 detik/20 MB, dan musik. Demo CDN pertama berdurasi lebih dari 15 detik; itu media contoh Stage 1, bukan batas upload customer.
5. **Akses dan publish.** Worker khusus, KV khusus, R2 bersama dengan prefix gift, Magic Studio Link, autosave, draft privat, dan snapshot publik. Link penerima hanya membaca snapshot yang sudah dipublikasikan.
6. **Uji customer.** Coba Couple foto saja, Crush dengan musik/video, scene yang dimatikan lalu dinyalakan, refresh tab, koneksi putus, dan preview penuh di 320/390/428 px serta desktop.

## Batas tahap ini

Tahap persiapan ini belum membuat Admin Editor atau menghubungkan checkout. Kode pembayaran dan gift lain tetap terpisah. Setelah customer Studio nyaman dipakai dan hasil publish sama dengan Gift Pages, Admin Editor dapat menambahkan daftar pesanan, pencarian, mode terima jadi, dan pemulihan akses di atas fondasi yang sama.

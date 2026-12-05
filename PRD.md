# Us, Replayed — Product Requirements Document

`Us, Replayed` adalah nama final untuk digital gift akhir tahun yang mengubah perjalanan sebuah hubungan menjadi pengalaman recap interaktif bergaya aplikasi musik. Produk ditujukan untuk customer yang ingin membuat gift sendiri melalui Studio, dengan opsi layanan terima jadi yang memakai sistem dan hasil akhir yang sama. Slug produk menggunakan `us-replayed`.

## Goal

- Membuat digital gift relationship recap yang emosional, mudah dibagikan, dan terasa familiar seperti pengalaman annual music recap.
- Memungkinkan customer menyelesaikan versi self edit dalam sekitar 5–8 menit tanpa harus pandai menulis.
- Menghasilkan gift yang kaya dan panjang dari input customer yang ringkas.
- Menyediakan opsi terima jadi tanpa membuat produk, database, atau renderer kedua.

## Target users

- Pasangan yang ingin merangkum perjalanan hubungan selama satu tahun.
- Orang yang sedang dekat atau memiliki crush.
- Pasangan LDR yang ingin merangkum jarak, panggilan, dan momen pertemuan.

## In scope

### Launch relationship modes

- Rilis pertama mendukung `couple` dan `crush`.
- Kedua mode memakai visual, struktur scene, dan renderer yang sama.
- Copy otomatis menyesuaikan status hubungan. Mode Couple dapat memakai istilah seperti “together”, sedangkan mode Crush tidak boleh menganggap mereka sudah berpacaran.
- LDR menjadi modifier opsional untuk mode Couple, bukan mode produk terpisah.
- Friendship dipersiapkan sebagai mode lanjutan setelah rilis pertama.

### Gift experience

- Mobile first, dengan rangkaian section vertikal yang berpindah saat penerima scroll ke bawah.
- Struktur UI memakai **Hybrid Player + Story**.
- Opening berbentuk album personal dengan foto utama, nama penerima, dan tombol Start Replay. Password dan hint bersifat opsional per gift.
- Setiap section tampil penuh. Scroll vertikal adalah navigasi utama, dengan tombol lanjut dan tombol panah keyboard sebagai alternatif.
- Foto, tipografi, glow, dan frame bergerak di dalam section ketika terlihat. `prefers-reduced-motion` menampilkan komposisi diam.
- Musik dapat dinyalakan setelah gesture penerima dan tetap berjalan saat scroll.
- Jika password aktif, Start Replay membuka password gate; jika tidak, cerita langsung dimulai. Musik dimulai sesudah gate dibuka.
- Kontrol previous, play/pause, dan next di section soundtrack berpindah antar lagu dari playlist gift. Tombol musik kecil di header tetap tersedia; judul lagu tidak muncul di sticky bottom.
- Section penutup dapat dibagikan seperti section lainnya; penerima dapat scroll kembali untuk mengulang.
- Arah visual memakai **Minimal Music Player**, yaitu opsi yang paling dekat dengan pengalaman Spotify.
- Fondasi visual memakai charcoal black, pure black, off-white, dan acid green; scene tertentu dapat memakai gradient warna terang seperti annual recap.
- Komponen utama memakai album artwork, rounded control, circular play button, progress, dan typography sans yang tegas.
- Kemiripan difokuskan pada pola penggunaan dan atmosfer aplikasi musik. Logo, nama, ikon khas, aset, serta susunan layar Spotify tidak disalin secara langsung.
- Tujuh belas section inti setelah opening: opening recap, tahun bersama, galeri pertama, Favorite Place, Top Places, top moments, galeri kedua, video memories, foto favorit, kalimat favorit, hal-hal kecil, auto timeline, soundtrack, top person, pesan akhir, ringkasan penuh, dan penutup. Section Our Top Tracks dan Us By The Numbers dihapus.
- Top Places adalah reveal berperingkat hingga lima tempat dengan foto dan nama sendiri. Section ini opsional dan dapat dimatikan tanpa mematikan Favorite Place; jika tidak ada data tempat, section tidak ditampilkan.
- Desktop mempertahankan artwork vertikal di tengah tanpa panel navigasi tambahan. Galeri berganti foto ketika diketuk dan menampilkan petunjuk kecil di bidang gelap; teks di atas foto memakai bidang gelap agar terbaca.
- Ringkasan akhir memakai lagu utama, tempat favorit, Top Moment, jumlah hari, jumlah menit hubungan yang dihitung dari tanggal, dan vibe hubungan. Data ini berasal dari gift, bukan akun Spotify.
- Semua section dapat diaktifkan atau dimatikan dari Studio tanpa menghapus data. Minimal satu section harus aktif.
- Copy tiap scene berada di konfigurasi gift dan dapat diubah tanpa mengedit renderer. Password/hint juga berada di konfigurasi gift.
- Semua content scene aktif secara default. Studio harus menyisakan minimal satu content scene aktif sebelum publish agar gift tidak menjadi player kosong.
- Menonaktifkan scene hanya menyembunyikannya dari gift dan tidak menghapus isi form, sehingga customer dapat mengaktifkannya kembali tanpa mengisi ulang.
- Runtime menghitung ulang urutan, progress, dan navigasi dari section yang aktif. Section yang dimatikan tidak boleh meninggalkan gap atau layar blank.
- Auto timeline memakai tanggal dari maksimal tiga Top Moments dan tidak meminta customer mengisi Januari–Desember secara terpisah.
- Setiap section memiliki tombol share yang mengekspor PNG 1080 × 1920 dari renderer dan frame visual yang sama dengan yang dilihat penerima. Pada perangkat yang mendukung, file dibuka di Share Sheet sehingga penerima bisa memilih Instagram Story; fallback mengunduh PNG.
- Musik latar, animasi kinetik, album cover, kontrol di scene soundtrack, dan tombol replay.
- Scene kosong disembunyikan atau diganti dengan konten otomatis; gift tidak boleh menampilkan placeholder kosong.

### Music and audio

- Customer dapat memilih beberapa musik bawaan atau mengunggah musik sendiri sebagai playlist gift. Lagu pertama menjadi Our Song di ringkasan akhir.
- Format upload awal mendukung MP3 dan M4A dengan batas ukuran yang menjaga proses upload tetap nyaman di jaringan seluler.
- Studio menyediakan preview, ganti musik, status upload, dan pesan pemulihan jika upload gagal.
- Audio baru dimulai setelah penerima membuka gift lewat Start Replay dan, bila aktif, memasukkan password.
- Musik berlanjut tanpa restart ketika scene berganti dan dapat dikontrol dari header serta scene soundtrack.
- Jika audio gagal dimuat, gift tetap dapat diselesaikan tanpa blank screen atau scene yang terkunci.
- Integrasi atau streaming langsung dari akun Spotify tidak termasuk dalam rilis pertama.

### Photos and videos

- Rilis pertama mendukung foto dan beberapa video pendek.
- Satu gift mendukung maksimal tiga video, masing-masing berdurasi maksimal 15 detik.
- Setiap Top Moment dapat memakai foto atau video sebagai media utama. Galeri mengumpulkan foto Top Moments dan foto tambahan menjadi dua komposisi bergerak; customer tidak perlu menulis cerita baru untuk setiap foto.
- Studio menyarankan 8 foto agar galeri terasa penuh, tetapi minimal 3 foto tetap dapat menghasilkan gift. Favorite Place, Top Places, dan Favorite Photo memilih dari foto yang sudah diunggah atau memakai foto baru.
- Video memakai poster image, lazy loading, dan hanya dimuat ketika scene yang bersangkutan akan dibuka.
- Hanya satu video boleh aktif pada satu waktu; video sebelumnya harus dihentikan dan dilepas dari playback ketika scene berpindah.
- Studio menampilkan progress upload, preview, ganti media, hapus media, serta pesan pemulihan ketika upload gagal.
- Foto dikompres dan diubah ke format web yang efisien sebelum atau saat upload.
- Video disimpan langsung ke R2 tanpa layanan transcoding.
- Format video rilis pertama dibatasi ke MP4 dengan codec H.264 dan audio AAC, maksimal 20 MB per file.
- Studio memeriksa format, ukuran, durasi, dan jumlah video sebelum meminta URL upload langsung yang terbatas pada gift tersebut.
- File MOV, HEVC, WebM, atau format lain ditolak dengan penjelasan singkat; Studio tidak melakukan konversi video di browser.
- Poster image dibuat dari frame video di perangkat customer dan disimpan sebagai file terpisah agar gift tidak perlu memuat video sebelum scene dibuka.
- Studio menolak video yang melebihi batas dan menjelaskan cara memperpendek atau mengubahnya menjadi MP4.

### Self edit Studio

- Lima tahap: About Us, Moments & Places, Story Details, Music & Video, lalu Preview & Publish. Langkah terakhir memainkan seluruh gift dari awal sampai akhir memakai renderer Gift Pages yang sama.
- Setiap content scene memiliki toggle tampil/sembunyi di langkah Studio yang relevan. Saat dimatikan, field scene diringkas tetapi data yang sudah diisi tetap disimpan.
- Validasi field bersifat conditional: field sebuah scene tidak wajib ketika scene tersebut dimatikan. Nama, cover, mode hubungan, dan minimal satu content scene tetap diperlukan untuk publish.
- Field global wajib dibatasi pada dua nama, mode Couple/Crush, tanggal hubungan/kenal, dan foto cover. Field momen, tempat, musik, video, kalimat, serta pesan hanya wajib ketika scene terkait diaktifkan.
- Setiap Top Moment menyimpan tanggal atau bulan agar Studio dapat menyusun auto timeline secara kronologis.
- Statistik tanggal dihitung otomatis.
- Jawaban berulang memakai pilihan chip, preset, dan contoh, bukan textarea panjang.
- Autosave, resume later, upload foto terkompresi, preview mobile, live preview desktop, dan publish final.
- Target waktu pengisian 5–8 menit.

### Writing assistance

- Rilis pertama memakai template lokal tanpa AI.
- Setiap field naratif menyediakan contoh yang sesuai dengan mode Couple atau Crush.
- Customer dapat memilih tone seperti romantic, playful, soft, atau casual untuk mengganti preset copy.
- Semua copy hasil preset tetap dapat diedit manual sebelum preview dan publish.
- Gift dan Studio tidak boleh bergantung pada API generative AI agar proses pengisian tetap cepat, stabil, dan tanpa biaya inference.

### Service modes

- `self_edit`: customer menerima akses Studio setelah pembayaran.
- `done_for_you`: admin mengisi Studio yang sama berdasarkan form ringkas customer.
- Kedua mode memakai schema data, renderer gift, link final, dan database yang sama.

### Launch pricing

- Harga promo launch self edit adalah **Rp25.000**.
- Harga promo launch terima jadi adalah **Rp40.000**, yaitu harga self edit ditambah jasa pengerjaan Rp15.000.
- Storefront menampilkan perbedaan layanan secara ringkas: self edit membuka Studio untuk customer, sedangkan terima jadi dikerjakan tim dari form singkat.
- Harga normal dan tanggal berakhirnya promo dapat ditetapkan mendekati peluncuran tanpa mengubah entitlement atau schema produk.

## Proposed product structure

```text
Storefront checkout
        ↓
Pilih layanan
        ├── Self Edit ──────→ Customer Studio
        └── Terima Jadi ────→ Admin Studio
                                  ↓
                         Preview → Publish
                                  ↓
                           Personal gift link
```

## Technical architecture

- Gift pages, Studio, dan Admin memakai domain **`us.for-you-always.my.id`**.
- Link penerima memakai `https://us.for-you-always.my.id/{giftId}` dan link Studio memakai path terpisah yang membawa token edit.
- Worker API memakai custom domain **`api-us.for-you-always.my.id`**. Hostname `workers.dev` hanya boleh dipakai untuk pengembangan atau fallback internal.
- Us, Replayed memakai Cloudflare Worker khusus untuk API produk, validasi akses Studio, CRUD draft, publish, dan upload policy.
- Data gift memakai KV namespace khusus agar schema, migrasi, dan insiden produk ini tidak memengaruhi gift lain.
- Foto, video, poster image, dan audio custom memakai bucket R2 media yang sudah ada dengan prefix terisolasi `us-replayed/{giftId}/`.
- Checkout tetap memakai DOKU gateway production yang sama dengan storefront.
- Data transaksi dan status pembayaran tetap memakai database order storefront yang sama; data isi gift tidak disimpan di database pembayaran.
- Setelah webhook pembayaran terverifikasi, gateway meminta Worker Us, Replayed membuat draft sesuai entitlement `self_edit` atau `done_for_you`, lalu mengembalikan link Studio.
- Gift pages hanya membaca config yang sudah dipublikasikan. Draft dan endpoint edit membutuhkan token Studio yang tidak muncul pada link penerima.
- Worker harus tersedia melalui custom domain production, bukan hanya hostname `workers.dev`, agar lebih tahan terhadap masalah akses ISP.

### Studio access and security

- Customer membuka Studio melalui **Magic Studio Link** yang dikirim setelah pembayaran berhasil.
- Public gift ID dan edit token merupakan dua nilai berbeda. Mengetahui link penerima tidak memberikan akses untuk mengedit.
- Edit token dibuat dengan random cryptographic value, hanya hash token yang disimpan di KV, dan endpoint edit memakai `Authorization: Bearer`.
- Magic link menaruh token pada URL fragment, bukan query parameter, agar token tidak terkirim sebagai referrer atau tercatat pada request server biasa.
- Setelah validasi, Studio menyimpan sesi pada `sessionStorage` perangkat tersebut dan membersihkan token dari address bar bila aman dilakukan.
- Admin dapat merotasi atau mencabut edit token tanpa mengganti public gift ID.
- Endpoint upload hanya mengeluarkan izin upload berumur pendek untuk prefix gift yang sesuai dan tidak menerima path media dari client secara bebas.

## Development order and approval gates

Pengerjaan harus mengikuti urutan berikut. Tahap berikutnya baru dimulai setelah visual dan pengalaman tahap sebelumnya disetujui oleh owner.

Breakdown teknis, dependency, test matrix, dan release gate tersedia di [Implementation Breakdown](./IMPLEMENTATION-PLAN.md).

### 1. Gift pages

- Gift penerima dibuat lebih dahulu menggunakan data demo yang realistis.
- Prioritas nomor satu adalah visual, storytelling, animasi, musik, pacing, dan pengalaman mobile.
- Seluruh scene inti harus dapat dicoba dari opening sampai ending sebelum Studio dibuat.
- Iterasi visual diteruskan sampai owner menyatakan hasilnya memuaskan.
- Acceptance gate: desain dan alur gift disetujui pada desktop serta viewport 320, 390, dan 428 px.

### 2. Studio Editor

- Studio dibuat setelah struktur dan schema konten gift sudah stabil.
- Prioritas nomor satu adalah visual Studio dan kemudahan customer ketika mengisi melalui ponsel.
- Setiap field Studio harus memiliki hubungan yang jelas dengan scene gift yang sudah disetujui.
- Studio harus menyediakan autosave, progress, contoh jawaban, preview lengkap, dan publish.
- Acceptance gate: customer baru dapat menyelesaikan self edit dalam 5–8 menit tanpa bantuan admin.

### 3. Admin pages

- Admin pages dibuat setelah flow Studio customer stabil.
- Admin menggunakan schema dan renderer yang sama dengan Studio customer.
- Fitur awal mencakup daftar gift, status draft/published, pencarian, buka Studio, mode terima jadi, dan tindakan pemulihan dasar.
- Acceptance gate: admin dapat memantau dan menyelesaikan order terima jadi tanpa mengubah data langsung di KV/database.

Pengerjaan admin tidak boleh mengalihkan fokus dari penyempurnaan gift pages dan Studio Editor pada dua tahap pertama.

## Success criteria

- Customer baru dapat menyelesaikan Studio di ponsel tanpa bantuan admin.
- Studio dapat menghasilkan 17 scene Gift Pages saat semuanya aktif, dan gift tetap utuh ketika customer hanya mengaktifkan scene yang mereka sukai.
- Toggle scene langsung tercermin di preview, tidak menghapus data, dan tidak menghasilkan gap pada progress Gift Pages.
- Draft tetap tersimpan ketika tab ditutup atau koneksi terputus.
- Gift tetap ringan dan lancar pada viewport 320, 390, dan 428 px.
- Opsi self edit dan terima jadi menghasilkan pengalaman penerima yang identik.
- Share card dapat diunduh atau dibagikan tanpa memperlihatkan kontrol Studio.

## Naming direction

Nama final produk adalah **Us, Replayed**, dengan slug `us-replayed`. Nama ini membawa asosiasi musik dan kenangan tanpa memakai nama `Spotify Wrapped` secara langsung.

## Out of scope for planning draft

- Integrasi akun Spotify atau pembacaan data WhatsApp.
- Penyalinan logo, nama, aset, atau trade dress Spotify secara langsung.
- Friendship mode pada rilis pertama.
- Bantuan menulis dengan AI pada rilis pertama.
- Implementasi kode, deployment, pembayaran, dan migrasi database sebelum PRD disetujui.

## Supporting documents

- [Implementation Breakdown](./IMPLEMENTATION-PLAN.md) — urutan kerja, acceptance gate, kontrak sistem, pengujian, dan rollout.

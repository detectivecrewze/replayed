# Us, Replayed — Implementation Breakdown

> Stage 1 visual direction changed on 3 December 2026 after owner feedback. As of 5 December, the local Gift Pages have a personal cover opening with optional password and hint, 17 vertical scroll sections, two interactive photo galleries, Favorite Place, optional Top Places ranking, autoplay video memories, a multi-song soundtrack scene, a full recap card, and per-section PNG share. Our Top Tracks and Us By The Numbers were removed. Copy, active scenes, playlist, and access settings live in the gift config. Earlier timed-modal Stage 1 tasks below are historical planning notes; align the Studio data contract and customer media upload with the revised Gift Pages before Stage 2.

Dokumen ini memecah PRD menjadi urutan kerja yang dapat langsung dipakai saat implementasi dimulai. Pengerjaan produk tetap mengikuti tiga approval gate utama: **Gift Pages → Studio Editor → Admin Pages**. Integrasi storefront, pembayaran, dan peluncuran dilakukan setelah ketiga pengalaman produk tersebut stabil.

## Aturan pelaksanaan

- Setiap tahap menghasilkan sesuatu yang dapat dicoba dan dinilai, bukan sekadar kumpulan file atau komponen terpisah.
- Tahap berikutnya baru dimulai setelah owner menyetujui acceptance gate tahap sebelumnya.
- Gift Pages memakai fixture lokal selama iterasi visual agar desain tidak bergantung pada Worker, KV, R2, atau pembayaran.
- Studio dan Admin memakai schema serta renderer Gift Pages yang sama. Tidak ada renderer khusus untuk layanan terima jadi.
- Implementasi baru boleh dimulai setelah PRD dan breakdown ini disetujui sebagai satu rencana.

## Dependency map

```mermaid
flowchart TD
    A[Demo content contract] --> B[Gift Pages visual prototype]
    B --> C[Story runtime and media playback]
    C --> D{Owner approves Gift Pages}
    D --> E[Freeze version 1 gift schema]
    E --> F[Worker, KV, R2 access foundation]
    E --> G[Studio five-step editor]
    F --> G
    G --> H[Preview, autosave, publish]
    H --> I{Owner approves Studio}
    I --> J[Admin Pages]
    J --> K{Owner approves Admin}
    K --> L[Storefront and DOKU fulfillment]
    L --> M[Sandbox end-to-end release test]
    M --> N[Production rollout]
```

## Stage 1 — Gift Pages

Tujuan tahap ini adalah menghasilkan pengalaman penerima yang lengkap, indah, dan lancar memakai data demo Couple dan Crush. Belum ada form Studio, Admin, atau ketergantungan backend pada tahap ini.

### 1.1 Demo content contract

**Yang dibuat**

- Dua fixture realistis: satu Couple dengan modifier LDR dan satu Crush.
- Bentuk data awal untuk identitas, cover, tanggal hubungan, tone, hingga tiga Top Moments, statistik, favorite phrase, final message, musik, dan media.
- Konfigurasi `enabled` per content scene dengan semua scene aktif secara default.
- Aturan fallback untuk field opsional, media gagal, dan teks yang terlalu panjang.
- Seeded demo data agar animasi, urutan scene, dan screenshot selalu dapat dibandingkan secara konsisten.

**Selesai ketika**

- Kedua fixture dapat menghasilkan sembilan scene inti tanpa placeholder kosong.
- Mode Crush tidak memakai copy yang menganggap penerima sudah berpacaran.
- Menghapus field opsional tetap menghasilkan alur yang utuh.
- Mematikan satu atau beberapa scene menghasilkan urutan baru tanpa gap dan tanpa menghapus data fixture scene tersebut.

### 1.2 Visual foundation

**Yang dibuat**

- Design tokens untuk charcoal black, pure black, off-white, acid green, gradient aksen, spacing, radius, typography, dan motion.
- Shell mobile full-screen serta frame desktop yang terasa seperti aplikasi musik tanpa menyalin trade dress Spotify secara langsung.
- Komponen visual dasar: artwork, track row, progress bar, circular play control, mini player, label statistik, dan scene frame.
- Safe-area support untuk notch, browser bar, dan viewport mobile dinamis.

**Selesai ketika**

- Opening dan satu scene contoh terlihat konsisten pada desktop serta viewport 320, 390, dan 428 px.
- Tidak ada elemen utama terpotong ketika browser bar mobile berubah tinggi.
- Identitas Us, Replayed tetap terlihat sebagai produk For You, Always.

### 1.3 Opening player and audio session

**Yang dibuat**

- Opening seperti album atau playlist dengan cover, nama, metadata recap, durasi, dan tombol Play.
- AudioContext atau elemen audio baru dimulai setelah gesture Play.
- Built-in track dan custom track memakai player yang sama.
- Mini player untuk pause, resume, mute, dan progress tanpa memulai ulang lagu saat scene berubah.
- Fallback yang membiarkan recap terus berjalan jika audio gagal dimuat.

**Selesai ketika**

- Audio berjalan setelah satu gesture pada Safari iPhone dan Chrome Android.
- Berpindah scene tidak me-restart musik.
- Keluar dari halaman, replay, dan membuka ulang gift tidak meninggalkan audio lama.

### 1.4 Story runtime

**Yang dibuat**

- Satu state machine untuk urutan scene, durasi, progress, pause, replay, dan scene interaktif.
- Scene queue dibentuk hanya dari content scene yang aktif; opening player dan summary player tetap menjadi shell di awal dan akhir.
- Auto-play dengan tap kanan/kiri, tekan dan tahan untuk pause, serta kontrol manual dari mini player.
- Pause otomatis saat tab tidak terlihat dan resume yang aman ketika tab kembali aktif.
- Durasi adaptif untuk scene teks panjang.
- Mode `prefers-reduced-motion` dengan transisi ringan dan kontrol manual.

**Selesai ketika**

- Navigasi cepat maju-mundur tidak membuat scene, timer, video, atau audio ganda.
- Scene interaktif menahan auto-play sampai interaksi selesai atau dilewati.
- Replay minimal lima kali tidak menambah listener, timer, atau media session yang tertinggal.
- Progress, tombol next/back, auto-play, dan durasi tetap benar untuk satu scene aktif maupun seluruh scene aktif.

### 1.5 Nine core scenes

**Urutan implementasi**

1. Opening dan relationship age.
2. Relationship genre dan most replayed phrase.
3. Top Moments dan auto timeline.
4. Year by numbers dan top person.
5. Final message dan summary player.

**Selesai ketika**

- Semua scene memakai data contract yang sama untuk Couple dan Crush.
- Semua content scene dapat dinonaktifkan secara independen, termasuk final message dan auto timeline.
- Timeline mengurutkan hingga tiga Top Moments dari tanggal atau bulan yang diberikan.
- Scene kosong disembunyikan atau mendapat copy otomatis yang sesuai mode.
- Final message kembali ke summary player dengan Replay dan Share Card.

### 1.6 Photo, video, and share-card rendering

**Yang dibuat**

- Lazy loading foto, poster image, dan MP4.
- Maksimal satu video aktif; video lama dihentikan dan resource playback dilepas saat scene berubah.
- Video mulai otomatis saat scene terlihat, muted agar musik tetap berjalan, dengan panah ramping di sisi foto untuk pindah klip. Resource video dilepas saat scene ditinggalkan.
- Generator share card yang memakai data gift dan cover customer tanpa memperlihatkan kontrol Studio.
- Download image dengan ukuran aman untuk WhatsApp dan Instagram Story.

**Selesai ketika**

- Gift dengan tiga video masing-masing 15 detik tetap dapat diselesaikan tanpa blank screen.
- Media gagal memuat tidak mengunci progress recap.
- Share card dapat diunduh pada mobile dan desktop dengan teks yang tetap terbaca.

### 1.7 Performance and visual approval

**Pemeriksaan**

- Desktop Chrome dan Safari atau WebKit.
- iPhone Safari asli serta Android Chrome jika perangkat tersedia.
- Viewport 320, 390, dan 428 px.
- Kondisi jaringan lambat, audio gagal, foto gagal, dan satu video gagal.
- Lima siklus Play → selesai → Replay.
- Tidak ada horizontal scroll, scene blank, timer bocor, audio ganda, atau video tetap hidup di background.

**Approval gate**

Owner menyetujui visual, pacing, animasi, musik, copy Couple, copy Crush, dan pengalaman mobile. Setelah gate ini, struktur scene menjadi dasar schema versi 1 dan perubahan besar pada Gift Pages harus diperlakukan sebagai perubahan schema.

## Stage 2 — Studio Editor

Tujuan tahap ini adalah membuat customer baru dapat mengubah fixture menjadi gift personal dalam 5–8 menit melalui ponsel. Backend yang dibangun pada tahap ini hanya mendukung Studio dan Gift Pages; Admin belum dibuat.

Urutan pelaksanaan tahap ini dimulai dari visual dan kemudahan Studio memakai data lokal, lalu preview lengkap dengan renderer Gift Pages yang sama. Setelah alurnya disetujui, kontrak data dibekukan dan Worker, KV, R2, autosave, serta publish dihubungkan. Rincian field dan pemetaan 17 scene ada di [Stage 2 Studio Preparation](./STAGE-2-STUDIO-PREP.md).

### 2.1 Freeze version 1 gift schema

**Yang dibuat**

- Schema versioned untuk `mode`, `profile`, `relationship`, `moments`, `stats`, `personality`, `message`, `theme`, `music`, dan `media`.
- Schema menyimpan `enabledScenes` secara eksplisit, terpisah dari data setiap scene, agar toggle tidak menghapus isi customer.
- Pemisahan draft dan published config.
- Normalizer serta validator yang dipakai oleh Studio, Worker, Gift Pages, dan Admin kelak.
- Migrator dasar agar penambahan field kecil tidak merusak gift yang sudah dipublikasikan.

**Selesai ketika**

- Fixture Couple dan Crush lolos validator yang sama.
- Published config hanya memuat field yang aman dibaca publik.
- Gift lama versi 1 tetap dapat dirender jika schema aplikasi bertambah secara kompatibel.
- Validator publish mewajibkan nama, cover, mode hubungan, dan minimal satu content scene aktif; requirement field lain mengikuti scene yang aktif.

### 2.2 Worker, KV, and Studio access foundation

**Yang dibuat**

- Cloudflare Worker khusus Us, Replayed pada `api-us.for-you-always.my.id`.
- KV namespace khusus untuk metadata, draft, dan published config.
- Public gift ID terpisah dari edit token.
- Token random, hash token di KV, validasi Bearer, token pada URL fragment, dan sesi pada `sessionStorage`.
- Origin allowlist untuk domain production dan localhost development.
- Revision metadata untuk mendeteksi draft server yang lebih baru sebelum autosave menimpa data.

**Selesai ketika**

- Public link tidak dapat membaca draft atau endpoint edit.
- Token salah, dicabut, atau dirotasi ditolak tanpa membocorkan detail gift.
- Refresh Studio mempertahankan sesi pada tab yang sama, sedangkan link penerima tidak pernah membawa edit token.

### 2.3 Media upload pipeline

**Yang dibuat**

- Upload policy berumur pendek dan terbatas pada prefix `us-replayed/{giftId}/` di bucket R2 bersama.
- Kompresi foto sebelum upload.
- Validasi video MP4 H.264/AAC, maksimal 20 MB, maksimal 15 detik, dan maksimal tiga video.
- Poster image lokal dari frame video.
- Upload musik MP3/M4A dengan progress, retry, cancel, ganti, dan hapus.
- Pembersihan media yang diganti sebelum publish serta pencatatan media aktif di config.

**Selesai ketika**

- Client tidak dapat memilih object key di luar prefix gift miliknya.
- File yang salah format ditolak sebelum upload dan mendapat pesan yang mudah dipahami.
- Koneksi putus tidak menghapus draft atau media yang sudah berhasil diunggah.

### 2.4 Five-step Studio UI

**Urutan langkah**

1. About Us.
2. Moments & Places.
3. Story Details.
4. Music & Video.
5. Preview & Publish.

**Yang dibuat**

- Progress yang jelas, navigasi kembali, autosave status, dan resume later.
- Preset lokal berdasarkan Couple atau Crush serta tone romantic, playful, soft, atau casual.
- Chip dan pilihan ringkas untuk jawaban berulang.
- Toggle pada setiap scene card. Scene yang dimatikan meringkas field-nya, mempertahankan data, dan langsung hilang dari preview.
- Batas karakter, contoh isi, dan error dekat field yang bermasalah.
- Live preview berdampingan pada desktop dan full preview pada mobile.

**Selesai ketika**

- Setiap field menunjukkan scene mana yang akan dipengaruhi.
- Customer dapat kembali ke langkah sebelumnya tanpa kehilangan input.
- Semua copy hasil template dapat diedit manual.
- Customer dapat mengaktifkan kembali scene tanpa mengisi ulang data yang pernah disimpan.
- Form tetap nyaman dipakai dengan satu tangan pada viewport 320 px.

### 2.5 Autosave, preview, and publish

**Yang dibuat**

- Autosave dengan debounce, local outbox untuk perubahan yang belum terkirim, retry setelah jaringan kembali, dan indikator status yang jujur.
- Preview memakai renderer Gift Pages production dan draft config yang sedang diedit.
- Publish melakukan validasi server, membuat snapshot published, dan tidak mengubah gift publik sampai snapshot valid tersimpan.
- Halaman Share menampilkan personal gift link, copy link, preview ulang, dan share card.

**Selesai ketika**

- Tab dapat ditutup setelah autosave lalu dilanjutkan tanpa kehilangan perubahan terakhir yang sudah dikonfirmasi tersimpan.
- Kegagalan publish tidak merusak published snapshot sebelumnya.
- Link penerima selalu membuka published config terakhir, bukan draft setengah jadi.

### 2.6 Studio usability approval

**Skenario uji**

- Customer pertama kali membuat mode Couple dengan foto saja.
- Customer pertama kali membuat mode Crush dengan satu custom music dan satu video.
- Couple LDR memakai tiga Top Moments dan tiga video.
- Upload salah format, koneksi terputus, refresh tab, token salah, dan publish ulang.

**Approval gate**

Owner menyetujui visual Studio dan satu pengguna baru dapat menyelesaikan gift valid dalam 5–8 menit tanpa bantuan admin. Gift hasil Studio harus sama kualitasnya dengan fixture yang dipakai pada Stage 1.

## Stage 3 — Admin Pages

Tujuan tahap ini adalah memberi admin cara aman untuk menangani layanan terima jadi dan memulihkan masalah customer tanpa menyunting KV atau R2 secara manual.

### 3.1 Admin access and gift list

**Yang dibuat**

- Auth admin terpisah dari Magic Studio Link customer.
- Daftar gift dengan pencarian public gift ID, order ID, email, dan nama customer.
- Filter status draft, published, needs attention, serta self edit atau done for you.
- Ringkasan waktu dibuat, terakhir disimpan, terakhir dipublikasikan, dan status media.

**Selesai ketika**

- Endpoint admin tidak dapat dipanggil memakai token Studio customer.
- Daftar tidak mengekspos edit token mentah atau isi pesan sensitif yang tidak diperlukan.

### 3.2 Done-for-you workflow

**Yang dibuat**

- Tombol membuka Studio yang sama dalam mode admin.
- Status bahan: menunggu bahan, sedang dikerjakan, menunggu review, revisi, dan selesai.
- Catatan internal ringkas yang tidak masuk ke published gift.
- Aksi copy preview link dan final link.

**Selesai ketika**

- Admin dapat membuat gift terima jadi dari draft sampai publish tanpa tool atau renderer khusus.
- Customer self edit dan customer terima jadi menerima format link serta hasil Gift Pages yang sama.

### 3.3 Recovery actions

**Yang dibuat**

- Rotasi atau pencabutan Magic Studio Link.
- Kirim ulang akses Studio melalui alur email gateway.
- Lihat error upload atau publish terakhir tanpa menampilkan secret.
- Tandai media yatim untuk proses cleanup yang aman.
- Audit log tindakan admin yang mengubah akses atau status publish.

**Selesai ketika**

- Token yang dirotasi langsung tidak dapat dipakai lagi.
- Admin dapat membantu customer yang kehilangan link tanpa mengganti public gift ID.
- Published gift tetap tersedia saat draft atau upload baru bermasalah.

### 3.4 Admin approval

**Approval gate**

Admin dapat menemukan order, membuka Studio, menyelesaikan pesanan terima jadi, merotasi akses, dan memulihkan publish tanpa mengedit KV, R2, atau database pembayaran secara langsung.

## Stage 4 — Storefront, DOKU, and production rollout

Tahap ini menghubungkan produk yang sudah disetujui ke alur pembelian For You, Always.

### 4.1 Storefront product setup

**Yang dibuat**

- Card Us, Replayed dan demo Gift Pages.
- Pilihan `self_edit` Rp25.000 dan `done_for_you` Rp40.000.
- Copy yang menjelaskan perbedaan layanan secara ringkas.
- Payload checkout memakai product ID dan entitlement yang stabil.

**Selesai ketika**

- Harga di UI, payload checkout, catalog gateway, dan email selalu sama.
- Cart bundle tetap menghasilkan satu pembayaran dan satu email order.

### 4.2 DOKU fulfillment integration

**Yang dibuat**

- Catalog entry pada DOKU gateway yang sudah ada.
- Generator idempotent yang meminta Worker Us, Replayed membuat draft setelah status pembayaran `paid` terverifikasi.
- Gateway menyimpan Studio URL dan gift URL di fulfillment row serta database order bersama.
- Email pembayaran berisi Magic Studio Link untuk self edit atau langkah kirim bahan untuk done for you.
- Duplikasi webhook tidak membuat gift kedua.

**Selesai ketika**

- Satu invoice yang diproses berulang tetap menghasilkan satu gift ID.
- Kegagalan Worker menempatkan fulfillment pada status yang dapat dicoba ulang tanpa mengirim email sukses palsu.
- Order status menampilkan link Studio hanya setelah draft siap.

### 4.3 Domain and environment setup

**Yang dibuat**

- `us.for-you-always.my.id` untuk Gift Pages, Studio, dan Admin.
- `api-us.for-you-always.my.id` untuk Worker API.
- KV binding khusus, R2 binding bersama, Worker secrets, CORS allowlist, dan gateway-to-product secret.
- Environment sandbox dan production dengan kode yang sama serta credential, namespace, dan domain berbeda.

**Selesai ketika**

- Sandbox tidak dapat membaca atau menulis namespace production.
- Production tidak memakai hostname `workers.dev` pada link customer.
- Secret tidak berada di source code, bundle browser, email, atau log.

### 4.4 Release verification

**Sandbox end-to-end**

1. Beli self edit Couple.
2. Beli self edit Crush.
3. Beli done for you.
4. Beli Us, Replayed dalam bundle dengan gift lain.
5. Ulangi callback dan webhook untuk invoice yang sama.
6. Isi Studio, upload media maksimum, preview, publish, buka gift, replay, dan download share card.
7. Pastikan satu order menghasilkan satu email dan link order status yang benar.

**Production rollout**

- Jalankan satu transaksi harga uji yang disetujui owner.
- Verifikasi DOKU paid → fulfillment → email → Magic Studio Link → publish → public gift.
- Kembalikan harga production sebelum card dibuka untuk customer.
- Pantau error checkout, fulfillment, email, upload, publish, dan gift load pada hari pertama.

**Release gate**

Produk dibuka untuk publik hanya setelah alur sandbox dan satu transaksi production berhasil dari checkout sampai gift final.

## API responsibility map

Endpoint final dapat disesuaikan saat implementasi, tetapi tanggung jawabnya harus tetap terpisah seperti berikut.

| Area | Responsibility | Access |
| --- | --- | --- |
| Public Gift | Membaca published config yang sudah dinormalisasi | Public, rate limited |
| Studio Session | Memvalidasi gift ID dan edit token | Bearer Studio token |
| Draft | Membaca dan menyimpan draft serta revision metadata | Bearer Studio token |
| Publish | Memvalidasi draft dan membuat published snapshot | Bearer Studio token atau Admin |
| Upload Policy | Memberi izin singkat untuk prefix R2 gift | Bearer Studio token |
| Internal Create | Membuat draft idempotent dari DOKU entitlement | Gateway service secret |
| Admin | Search, status, recovery, dan token rotation | Admin auth |

## Storage layout

```text
KV
├── gift:{giftId}:meta
├── gift:{giftId}:draft
└── gift:{giftId}:published

R2 shared bucket
└── us-replayed/{giftId}/
    ├── photos/
    ├── videos/
    ├── posters/
    └── audio/
```

Metadata menyimpan status, schema version, entitlement, hash token, order reference, revision, dan timestamps. Isi naratif draft tidak masuk ke database pembayaran atau analytics.

## Cross-stage test matrix

| Dimension | Required coverage |
| --- | --- |
| Relationship | Couple, Couple + LDR, Crush |
| Service | Self edit, done for you |
| Moments | 3 minimum, 5 maximum, tanggal tidak berurutan |
| Scene visibility | Semua aktif, satu scene aktif, kombinasi acak, toggle off lalu on kembali |
| Media | Foto saja, 1 video, 3 video, broken media, custom music, built-in music |
| Viewport | 320, 390, 428 px, desktop |
| Browser | Safari iPhone, Chrome Android, desktop Chrome, WebKit/Safari |
| Network | Slow load, upload retry, offline autosave, Worker timeout |
| Access | Token valid, salah, dicabut, dirotasi, public link tanpa token |
| Payment | Self edit, done for you, bundle, duplicate webhook, delayed fulfillment |
| Lifecycle | Refresh, close/reopen Studio, publish ulang, five replays |

## Observability and privacy

- Catat event operasional: checkout paid, draft created, Studio opened, step completed, upload failed, preview opened, publish succeeded or failed, gift played, recap completed, dan share card downloaded.
- Analytics tidak boleh menyimpan isi pesan, nama lengkap, token, URL media privat, atau teks Top Moments.
- Setiap error memakai correlation ID yang dapat dicocokkan antara gateway dan Worker tanpa menampilkan secret kepada customer.
- Admin memperlihatkan status yang dapat ditindaklanjuti, bukan raw stack trace.

## Deferred launch settings

Keputusan berikut tidak mengubah arsitektur atau urutan implementasi dan dapat ditetapkan mendekati peluncuran:

- Tanggal berakhirnya promo Rp25.000/Rp40.000 dan harga normal setelah promo.
- Masa cleanup draft yang tidak pernah dipublikasikan dan media yatim.
- Daftar musik bawaan final serta lisensi atau sumber setiap track.

## Definition of done

Us, Replayed siap diluncurkan ketika semua kondisi berikut terpenuhi:

- Gift Pages disetujui owner pada desktop dan tiga viewport mobile.
- Customer baru menyelesaikan self edit dalam 5–8 menit.
- Admin menyelesaikan order terima jadi tanpa akses manual ke KV atau R2.
- Sandbox dan production memakai kode yang sama dengan resource serta credential terpisah.
- DOKU fulfillment idempotent dan menghasilkan satu email akses per order.
- Public gift tidak dapat membuka draft atau endpoint edit.
- Gift dengan media maksimum tetap lancar, dapat direplay, dan tidak meninggalkan audio atau video aktif.
- Share card berhasil diunduh dan tidak menampilkan kontrol Studio.
- Semua content scene dapat ditoggle tanpa kehilangan data, gap progress, atau layar kosong; publish menolak gift dengan nol content scene aktif.

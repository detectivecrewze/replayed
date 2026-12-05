# Admin dashboard — Us, Replayed

Dashboard ini memakai Worker `us-replayed-api`, KV namespace Us, Replayed yang asli, dan bucket R2 media bersama dengan prefix `us-replayed/`. Tidak ada KV atau database lokal. Gift QA yang dibuat di sini benar-benar tersimpan di KV asli; beri nama jelas agar mudah dibedakan dari gift customer.

## Uji lokal

```powershell
cd C:\Users\aldor\.codex\worktrees\f01f\snoopy-gift-standalone\us-replayed
npm run dev:admin
```

Buka `http://127.0.0.1:3140/admin`. Server lokal membaca `US_REPLAYED_ADMIN_TOKEN` dari `.env.admin` yang diabaikan Git, lalu meneruskan hanya permintaan admin yang diperlukan ke Worker. Browser tidak menerima token admin. Server hanya mendengarkan di `127.0.0.1`.

Di dashboard, klik **Buat gift otomatis**. Worker membuat ID `auto-...` dan link customer tanpa meminta nama atau jenis hubungan. Customer memilih Couple atau Crush dan mengisi nama di Studio. Pada gift yang sudah ada, **Link customer** membuat link edit tambahan yang bisa disalin; link yang pernah dikirim tetap berlaku. **Buka Studio** membuat link admin tanpa mematikan link customer atau tab admin lain. Link admin berlaku 30 hari; jika kedaluwarsa, buka lagi lewat dashboard. Link Studio lengkap memuat `#edit=` dan tetap terlihat setelah halaman dibuka atau di-refresh. Studio menyimpan draft di KV dan media di R2. Setelah publish, daftar menampilkan link gift publik `/auto-...` tanpa `.html`; gift lama `/replay-...` tetap didukung. Tombol **Hapus** menghapus draft, snapshot publik, metadata, dan seluruh token Studio dari KV setelah konfirmasi. Foto dan video di R2 tidak ikut dihapus.

## Situs online

`https://us.for-you-always.my.id/admin` meminta password dashboard yang dipasang sebagai secret `ADMIN_DASHBOARD_PASSWORD` di Worker. Worker menukarnya menjadi sesi bertanda tangan yang berlaku delapan jam; sesi disimpan hanya di session storage tab tersebut. `ADMIN_TOKEN` yang panjang tetap di Worker dan proxy lokal, bukan di build Vercel. Link Studio customer `/studio#edit=...` berisi akses edit; bagikan hanya kepada pemilik gift.

Dashboard ini mengelola pembuatan, daftar, dan akses edit. Integrasi checkout, pesanan, serta layanan terima jadi otomatis belum dibuat. Pembuatan gift melalui dashboard sekarang adalah tindakan admin manual.

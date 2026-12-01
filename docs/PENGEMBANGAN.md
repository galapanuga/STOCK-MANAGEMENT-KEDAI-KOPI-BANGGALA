# Panduan Pengembangan Banggala Stock

Gunakan panduan ini saat memperbaiki bug atau menambah fitur. Baca
[Arsitektur](ARSITEKTUR.md) untuk keputusan yang perlu dijaga, dan
[Panduan Operasional](PANDUAN-OPERASIONAL.md) untuk alur kasir dan admin.

## Mulai dari lingkungan yang aman

Gunakan Node.js **22.12+** dan npm dari akar repositori.

```bash
npm ci
npm run dev
```

- **Mode lokal:** jalankan tanpa kedua variabel `VITE_SUPABASE_*`. Lihat
  [akun awal lokal](../README.md#mode-lokal-tanpa-supabase). Gunakan profil
  browser terpisah untuk percobaan yang mengubah data lokal.
- **Mode cloud:** salin [`.env.example`](../.env.example) menjadi `.env` dan
  isi URL serta kunci publik **proyek staging**. Ikuti
  [setup Supabase](../supabase/PANDUAN.md). Jangan gunakan data produksi
  untuk mencoba perubahan stok, akun, atau pemulihan.
- **PWA:** jalankan `npm run build`, lalu `npm run preview`. Service worker
  tidak aktif pada `npm run dev`.

## Cari titik perubahan

| Yang mau diubah atau diperiksa | Mulai dari | Lanjutkan bila menyentuh data |
| --- | --- | --- |
| Login, sesi, peran, ganti password sendiri | [`LoginPage`](../src/pages/LoginPage.tsx), [`ProtectedRoute`](../src/components/ProtectedRoute.tsx), [`AuthContext`](../src/context/AuthContext.tsx) | [`auth.ts`](../src/lib/auth.ts) untuk lokal; [`sesiPerangkat.ts`](../src/lib/sesiPerangkat.ts) untuk logout otomatis dan sesi perangkat; [`supabase.ts`](../src/lib/supabase.ts) dan `profiles` untuk cloud |
| Daftar, tambah, ubah status, atau reset password pengguna | [`PenggunaPage`](../src/pages/PenggunaPage.tsx), [`DataContext`](../src/context/DataContext.tsx) | [`edgeAdmin.ts`](../src/lib/edgeAdmin.ts) → [`admin-pengguna`](../supabase/functions/admin-pengguna/index.ts) → Auth Admin atau RPC profil |
| Katalog bahan, stok minimum, satuan, atau resep | [`BahanPage`](../src/pages/BahanPage.tsx), [`MenuPage`](../src/pages/MenuPage.tsx) | `DataContext`, [`menu.ts`](../src/lib/menu.ts), [`cloudDb.ts`](../src/lib/cloudDb.ts) dan [`schema.sql`](../supabase/schema.sql) |
| Catat, ubah, hapus, atau koreksi transaksi | [`PenjualanPage`](../src/pages/PenjualanPage.tsx), [`MutasiPage`](../src/pages/MutasiPage.tsx) | `DataContext` → [`outboxQueue.ts`](../src/lib/outboxQueue.ts) → [`rpc.ts`](../src/lib/rpc.ts) → RPC di `schema.sql`; ID klien dibuat di [`id.ts`](../src/lib/id.ts) |
| Saldo, penanda restock, grafik, periode laporan, atau CSV | [`DashboardPage`](../src/pages/DashboardPage.tsx), [`LaporanPage`](../src/pages/LaporanPage.tsx) | [`stock.ts`](../src/lib/stock.ts), [`format.ts`](../src/lib/format.ts), [`csv.ts`](../src/lib/csv.ts); jam buka WIB di [`operasional.ts`](../src/lib/operasional.ts) |
| Identitas kedai, jam, kategori, satuan, atau log | [`PengaturanPage`](../src/pages/PengaturanPage.tsx), `DataContext` | [`types.ts`](../src/types.ts), `cloudDb.ts`, tabel `pengaturan` dan `log_aktivitas` |
| Data contoh, backup, restore, reset, atau migrasi | `PengaturanPage` dan `DataContext` | [`storage.ts`](../src/lib/storage.ts), [`seed.ts`](../src/lib/seed.ts), [`dataAwal.ts`](../src/lib/dataAwal.ts), `cloudDb.ts`, RPC penggantian data di `schema.sql` |
| Transaksi tertunda, konflik, atau data antarperangkat berbeda | [`StatusKoneksi`](../src/components/StatusKoneksi.tsx), `AuthContext` | `outboxQueue.ts`, [`sinkron.ts`](../src/lib/sinkron.ts), [`peristiwa.ts`](../src/lib/peristiwa.ts), `cloudDb.ts`, dan publikasi Realtime di `schema.sql` |
| Rute, navigasi, fokus dialog, tema, atau pembaruan aplikasi | [`App.tsx`](../src/App.tsx), [`Layout`](../src/components/Layout.tsx), [`components/ui`](../src/components/ui/), [`ToastContext`](../src/context/ToastContext.tsx) | Tema: [`PilihTema`](../src/components/PilihTema.tsx), [`index.html`](../index.html), [`styles.css`](../src/styles.css). PWA: [`PembaruanAplikasi`](../src/components/PembaruanAplikasi.tsx), [`vite.config.ts`](../vite.config.ts). |

## Alur kerja memperbaiki bug

1. Catat tindakan, peran, mode, koneksi, URL/lingkungan, hasil aktual, dan
   hasil yang diharapkan. Untuk bug sinkronisasi, catat perangkat dan akun
   pembuat entri. Jangan lampirkan token, password, atau backup asli.
2. Reproduksi dengan data uji. Bedakan masalah formulir, gagal simpan ke
   IndexedDB, penolakan server, dan hasil server yang belum tampil. Untuk stok,
   bandingkan riwayat mutasi sebelum menyimpulkan rumus saldo keliru.
3. Perbaiki sumber aturan yang dipakai bersama. Jika validasi stok berubah,
   periksa perilaku lokal (`DataContext`, `menu.ts`, `stock.ts`) **dan** RPC
   cloud. Tambahkan cek regresi pada lapisan yang gagal.
4. Ulangi langkah reproduksi dan uji jalur terkait di bawah. Jika pesan atau
   prosedur pengguna berubah, perbarui panduan yang merujuknya.

## Alur kerja menambah fitur

| Langkah | Periksa saat relevan |
| --- | --- |
| 1. Tentukan perilaku | Siapa boleh memakai fitur? Apa yang terjadi di mode lokal, cloud, offline, dan saat server menolak? |
| 2. Tentukan bentuk data | Tambah atau gunakan kembali tipe di `types.ts` dan input aksi `DataContext`; tentukan nilai untuk data lama. |
| 3. Sesuaikan database | Ubah `schema.sql` jika kontrak server berubah. Periksa tabel, constraint, RPC, RLS, grant, indeks, dan publikasi untuk data yang perlu Realtime. |
| 4. Sesuaikan koneksi data | Perbarui mapper `cloudDb.ts`, wrapper `rpc.ts`, atau klien Edge Function yang terkait. Periksa baca, tulis, dan snapshot. |
| 5. Pertahankan kompatibilitas perangkat | Jika aksi diantrikan, periksa `OutboxAksi`, payload, `kirimItemKeCloud`, perilaku retry, serta entri dari build lama. |
| 6. Implementasikan operasi | Tempatkan validasi dan perubahan state yang dipakai bersama di `DataContext`; pertahankan urutan tulis antrean sebelum menampilkan sukses untuk transaksi. |
| 7. Hubungkan UI | Gunakan komponen yang ada; sentuh `App.tsx` dan `Layout.tsx` jika butuh rute/menu baru. Periksa akses staf/admin serta keadaan gagal, menyimpan, dan kosong. |
| 8. Verifikasi | Jalankan cek lokal, tambahkan regresi yang relevan, dan uji alur nyata di staging untuk perubahan cloud/offline. |
| 9. Dokumentasikan dan rilis | Gunakan [peta dokumentasi di `AGENTS.md`](../AGENTS.md#dokumentasi-adalah-bagian-dari-perubahan), perbarui panduan terdampak, dan jalankan `npm run docs:check`. Ikuti [urutan rilis](../supabase/PANDUAN.md#81-pembaruan-proyek-yang-sudah-berjalan) jika bergantung pada backend. |

**Contoh: filter alasan pengeluaran di laporan.** `Mutasi.alasan` sudah
tersedia dan diekspor di CSV detail. Mulai dari `LaporanPage` dan gunakan
data mutasi yang ada; tidak perlu tabel, RPC, atau jenis outbox baru.
Tentukan apakah filter hanya berlaku untuk detail mutasi dan CSV detail,
atau juga ringkasan. Jika hanya detail, pastikan saldo awal/akhir tetap
dihitung dari seluruh riwayat. Uji mutasi tanpa alasan, reset filter,
periode kosong, dan kesesuaian baris di layar dengan CSV.

## Perubahan kontrak yang perlu perhatian

- **SQL:** `CREATE TABLE IF NOT EXISTS` tidak menambah kolom pada instalasi
  lama. Gunakan perubahan eksplisit seperti `ALTER TABLE ... ADD COLUMN IF
  NOT EXISTS` bila sesuai, dan uji skema baru maupun upgrade dari versi
  sebelumnya. `CREATE OR REPLACE FUNCTION` cocok untuk definisi dengan
  tanda tangan dan tipe hasil yang kompatibel. Jika kontrak RPC berubah,
  koordinasikan wrapper dan grant; hindari menghapus fungsi yang masih
  dipakai klien lama. Uji izin server sebagai staf/admin, jangan hanya
  mengandalkan halaman yang disembunyikan.
- **Snapshot dan backup:** tambah versi format bila representasi baru tidak
  bisa dibaca dengan aturan saat ini. Tentukan migrasi yang memelihara data
  lama, sesuaikan `normalisasiDB` dan `bacaBackup`, lalu uji cache lama serta
  backup yang diunduh sebelum perubahan. Periksa `dbKeBarisCloud` dan pembaca
  snapshot SQL jika field ikut migrasi/restore. Nama kunci penyimpanan dan
  versi format adalah dua hal berbeda.
- **Outbox:** payload bisa dibuat sebelum aplikasi diperbarui. Pertahankan
  kemampuan membaca bentuk lama atau buat migrasi yang eksplisit. Jangan
  ubah pemilik atau buat ID transaksi baru saat retry. Uji permintaan
  yang berhasil di server tetapi responsnya hilang, terutama aksi dengan
  beberapa request.
- **Paginasi dan waktu:** ambil semua halaman yang diperlukan untuk saldo,
  gunakan urutan yang stabil dan indeks yang sesuai. Untuk perubahan tanggal,
  periksa jam kedai, batas periode laporan, dan tanggal nomor penjualan;
  jangan mengasumsikan semuanya memakai zona waktu yang sama.
- **Kode dan pesan:** pertahankan penamaan yang dipakai modul sekitar.
  Validasi data di batas input, backup, dan RPC. Jika menambah kode penolakan
  bisnis, periksa pemetaan pesan di `rpc.ts` dan klasifikasi konflik di
  `outboxQueue.ts`.

## Pemeriksaan sebelum rilis

```bash
npm run typecheck
npm test
npm run build
npm run docs:check
```

`docs:check` memeriksa tautan lokal, anchor heading Markdown, dan spasi di
akhir baris di luar blok kode. Periksa lewat review apakah isi panduan sudah
sesuai dengan perilaku aplikasi.

[`qa-sementara.ts`](../qa-sementara.ts) adalah skrip regresi Node yang
dijalankan `npm test`. Gunakan `cek` untuk kondisi, `sama` untuk nilai
eksak, dan `dekat` untuk perbandingan numerik dengan toleransi. Cakupannya
meliputi seed, stok/resep, status WIB, pembacaan backup lama, kegagalan cache,
penulisan antrean yang dibatalkan, kepemilikan antrean, penanda sesi perangkat,
batas diam, dan snapshot usang.
Cek penyimpanan browser menggunakan stub; skrip ini tidak membuktikan
perilaku Realtime, RLS, service worker, atau Edge Function yang sudah dideploy.

Skenario dua perangkat harus diuji di staging dengan dua browser:

1. Perangkat A mencatat penjualan saat offline, lalu perangkat B login dengan
   akun yang sama. Pastikan B tetap masuk setelah A dibuka kembali.
2. Sambungkan A. Antreannya tidak boleh terkirim; A diminta login ulang dan
   transaksinya tetap ada sampai A login lagi.
3. Setelah A login lagi, pastikan B keluar dan antrean A terkirim tepat satu
   kali. Sebelum A login lagi, pastikan B masih dapat memperbarui sesi dan
   mencatat transaksi. Periksa `profiles.sesi_aktif` dan riwayat di database.

Jalankan juga [regresi SQL sesi dan penjualan](../supabase/qa-sesi-penjualan.sql)
di database uji kosong. Uji ini memakai sesi dan data sintetis, lalu membatalkan
semua perubahan. Cakupannya meliputi RLS, RPC, registrasi sesi lama, pemulihan
penjualan yang tanggalnya dikoreksi, dan nomor urut 999–1000.

| Jika perubahan menyentuh… | Verifikasi tambahan |
| --- | --- |
| Stok, transaksi, atau resep | Uji resep biasa, menu tanpa resep, stok pas/kurang, serta koreksi/hapus sebagai admin. Bandingkan saldo dan riwayat pada perangkat kedua. |
| Sinkronisasi | Putuskan jaringan, simpan, sambungkan kembali, dan cek bahwa satu transaksi masuk satu kali. Uji pergantian akun saat tertunda, konflik stok, serta refresh yang bertabrakan dengan perubahan baru. |
| Login, sesi, atau perangkat | Uji logout pada input pertama setelah batas diam. Di Mode Lokal, buka dua tab: tab kedua diblokir sampai tab pertama ditutup. Di mode cloud, jalankan skenario dua perangkat di atas. |
| Akun, role, RLS, atau Edge Function | Jalankan `deno check supabase/functions/admin-pengguna/index.ts` jika fungsi berubah. Di staging uji staf dan admin, status nonaktif/sesi lama, serta perubahan dua admin yang berjalan bersamaan. |
| Backup dan SQL | Uji backup lama/baru, file tidak valid, migrasi ke cloud kosong lalu percobaan ulang, dan pemulihan yang disengaja. Jalankan di staging dengan data uji. |
| PWA, tema, atau navigasi | Uji build pratinjau di browser: pemasangan, buka ulang offline, pemberitahuan versi baru, pilihan tema, serta fokus/navigasi keyboard jika terkait. |

Lihat [checklist go-live](../supabase/PANDUAN.md#14-checklist-go-live) dan
[status verifikasi rilis](../supabase/PANDUAN.md#16-status-verifikasi)
untuk membedakan hasil tes kode, staging, dan produksi.

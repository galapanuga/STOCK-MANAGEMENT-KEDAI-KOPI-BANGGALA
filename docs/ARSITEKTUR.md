# Arsitektur Banggala Stock

Banggala Stock mencatat kuantitas bahan, resep, mutasi stok, dan penjualan
untuk satu kedai. Penjualan tidak menyimpan harga, HPP, atau omzet. Untuk
mengubah sistem, buka [Panduan Pengembangan](PENGEMBANGAN.md).

## Mode aplikasi dan lapisan kode

| Mode | Identitas | Data bisnis |
| --- | --- | --- |
| Lokal | Akun browser, password diverifikasi dengan PBKDF2 di `src/lib/auth.ts` | State React dan snapshot `localStorage` pada satu profil browser. Koneksi internet tidak mengaktifkan sinkronisasi. |
| Cloud | Supabase Auth dengan email sintetis `username@banggala.local`; role dan status akun dari `profiles` | PostgreSQL sebagai acuan setelah sinkronisasi. Browser menyimpan snapshot dan antrean IndexedDB. Saat offline, aplikasi bergantung pada cache dan profil yang tersedia. |

`src/lib/supabase.ts` memilih mode berdasarkan konfigurasi `VITE_SUPABASE_URL`
dan `VITE_SUPABASE_ANON_KEY`.

1. [`src/main.tsx`](../src/main.tsx) memasang `ToastProvider`, `AuthProvider`,
   `DataProvider`, lalu aplikasi. [`src/App.tsx`](../src/App.tsx) mendefinisikan
   rute dan batas akses halaman.
2. Halaman di `src/pages/` mengelola formulir dan tampilan.
   [`DataContext.tsx`](../src/context/DataContext.tsx) menyediakan operasi bisnis
   lewat `useData`, memvalidasi input, dan menyusun perubahan optimistis.
   [`AuthContext.tsx`](../src/context/AuthContext.tsx) memegang sesi, profil,
   snapshot `DB`, penyimpanan cache, dan langganan Realtime.
   [`sesiPerangkat.ts`](../src/lib/sesiPerangkat.ts) menyimpan penanda sesi
   perangkat dan waktu aktivitas terakhir.
3. `src/lib/` berisi aturan stok dan resep, penyimpanan, sinkronisasi, serta
   klien Supabase. [`schema.sql`](../supabase/schema.sql) mendefinisikan aturan
   database; [`admin-pengguna`](../supabase/functions/admin-pengguna/index.ts)
   mengelola akun cloud yang memerlukan akses Supabase Auth Admin.

## Model data dan aturan stok

| Data aplikasi ([`types.ts`](../src/types.ts)) | Penyimpanan cloud | Yang perlu dipertahankan |
| --- | --- | --- |
| `Bahan`, `Mutasi` | `bahan`, `mutasi` | Saldo dihitung dari total masuk dikurangi keluar oleh `hitungStok`; tidak ada kolom saldo di `bahan`. Riwayat lama masih memengaruhi stok saat ini. |
| `Menu`, `ResepItem` | `menu`, resep di kolom JSON | Kuantitas resep berlaku per porsi dan memakai satuan bahan. Menu tanpa resep tetap bisa dijual. |
| `Penjualan`, `ItemPenjualan` | `penjualan`, item di kolom JSON; nomor dari `penjualan_counter` | Item menyimpan nama menu saat transaksi dibuat. `metodeBayar`/`metode_bayar` hanya menandai Tunai atau QRIS, tanpa nominal; transaksi lama boleh kosong. Mutasi otomatis terhubung lewat `penjualanId`/`penjualan_id`. Koreksi mutasi tersebut lewat penjualan. |
| `User` | Supabase Auth dan `profiles` | `passwordHash` dan `salt` hanya untuk akun lokal. `sesiAktif`/`sesi_aktif` menandai sesi perangkat cloud yang terakhir login. Pengelolaan akun cloud memakai `edgeAdmin.ts` dan Edge Function. |
| `Pengaturan`, `LogAktivitas` | `pengaturan`, `log_aktivitas` | Pengaturan kedai memakai baris `utama`. Snapshot cloud membaca maksimal 200 log terbaru. |

[`cloudDb.ts`](../src/lib/cloudDb.ts) memetakan baris PostgreSQL ke tipe
aplikasi dan sebaliknya. [`stock.ts`](../src/lib/stock.ts) menghitung saldo dan
laporan; [`menu.ts`](../src/lib/menu.ts) menghitung kebutuhan bahan. Pemeriksaan
lokal memberi umpan balik awal, sedangkan RPC cloud memeriksa aturan dengan
data server. `catat_penjualan` menentukan nomor final dan membuat mutasi
dalam satu transaksi. `ubah_penjualan` mengganti mutasi terkait; penghapusan
penjualan menghapus mutasi terkait melalui `ON DELETE CASCADE`.

## Alur tulis: dari formulir ke server

1. **Catat penjualan, mutasi, atau perubahan katalog.** `DataContext`
   memvalidasi input dan menunggu `simpanKeAntrean`. Di mode cloud fungsi ini
   menunggu transaksi `antrekanAksi` di IndexedDB selesai. Jika gagal, operasi
   melaporkan gagal simpan sebelum `setDb` memperbarui tampilan. Di mode lokal
   fungsi tersebut langsung kembali; perubahan state kemudian disimpan ke cache.
2. **Kirim dengan identitas pemilik.** `prosesAntreanOutbox` menggunakan
   `pemilikId` dan token sesi akun yang cocok. Sebelum mengirim, penanda
   `sesi_aktif` dibandingkan dengan `session_id` dari token pemilik; perangkat yang sudah
   digantikan berhenti dan diminta login lagi. Jika pemeriksaan itu gagal
   karena profil belum tersedia, antrean tetap tertunda. Server juga menolak
   akses bisnis dari sesi yang sudah digantikan melalui RLS, RPC, dan Edge
   Function. Sesi lama tetap bisa membaca profil sendiri untuk mendeteksi
   pergantian perangkat.
   `kirimItemKeCloud` memakai
   [`rpc.ts`](../src/lib/rpc.ts) untuk transaksi stok dan `cloudDb.ts` untuk
   data master. Satu entri bisa memicu beberapa permintaan (misalnya bahan
   baru dengan mutasi stok awal), jadi jangan anggap semuanya satu transaksi.
3. **Terapkan hasil.** Setelah pengiriman berhasil, entri dihapus. Untuk
   penjualan, peristiwa `penjualan-tersimpan` membawa penjualan dan mutasi
   hasil server agar tampilan lokal mengikuti data final. Galat koneksi
   menyisakan antrean; penolakan bisnis yang dikenali masuk status `konflik`.
4. **Tangani entri tertahan.** Hanya pemilik bisa `cobaUlangKonflik`. Admin
   aktif yang sedang online bisa `abaikanKonflik` setelah konfirmasi. Entri
   lama tanpa `pemilikId` dipertahankan untuk ditinjau dan tidak dikirim.

`simpanPengaturan` dan `catatLog` berbeda: keduanya memperbarui state dahulu
dan memanggil `kirimAtauAntrekan` di belakang layar. Jika penyimpanan antrean
gagal, aplikasi menerbitkan peringatan. Kelola akun cloud memakai Edge Function
secara langsung; migrasi, pemulihan, dan reset cloud memeriksa
`pastikanAntreanKosong` pada perangkat tersebut sebelum menjalankan RPC.

## Alur baca: startup, refresh, dan Realtime

1. `AuthContext` membaca snapshot melalui `inisialisasiDB`, lalu memulihkan
   sesi/profil. Cache yang hilang memungkinkan pembuatan data awal; cache yang
   rusak menghentikan startup dan dipertahankan untuk pemulihan.
2. [`sinkron.ts`](../src/lib/sinkron.ts) menjalankan `sinkronkanAwal` ketika
   sesi cloud tersedia. Antrean dikirim dahulu. Antrean tertunda milik akun
   saat ini menahan refresh snapshot; konflik dan antrean milik akun lain
   tidak menahannya.
3. `muatDBSupabase` membaca penjualan dan mutasi dengan kursor tanggal turun
   lalu ID naik. `terapkanSnapshot` menolak snapshot saat prosesnya sudah tidak
   berlaku atau revisi state berubah selama pengambilan. Apabila revisinya
   berubah, `AuthContext` mencoba sinkronisasi ulang. Sesi juga diperiksa
   sebelum dan sesudah pengambilan.
4. Realtime memperbarui `profiles`, `pengaturan`, `bahan`, `menu`, `mutasi`,
   dan `penjualan`, serta menerima penambahan entri `log_aktivitas`.
   [`peristiwa.ts`](../src/lib/peristiwa.ts) menyalurkan peristiwa di dalam
   aplikasi, misalnya perubahan antrean atau permintaan refresh.

[`vite.config.ts`](../vite.config.ts) mengatur precache aset PWA dan
`NetworkOnly` untuk permintaan jaringan ke `*.supabase.co`. Data offline
mengandalkan snapshot aplikasi dan IndexedDB. Pendaftaran service worker dan
notifikasi versi diurus oleh
[`PembaruanAplikasi.tsx`](../src/components/PembaruanAplikasi.tsx).

## Izin, pemulihan, dan batas data

- `ProtectedRoute` dan `AdminRoute` mengatur akses halaman. Di cloud, RLS
  mengatur akses tabel, dan RPC memeriksa profil aktif serta peran yang
  dibutuhkan. Klien tidak menulis langsung ke tabel transaksi stok.
- Edge Function `admin-pengguna` memverifikasi token dan admin aktif sebelum
  memakai `service_role`. Permintaan `update` memanggil
  `banggala_ubah_profil_admin` untuk perubahan profil, lalu memperbarui status
  login di Auth jika diperlukan. Perubahan profil dan Auth bisa gagal secara
  terpisah. Perangkat offline mungkin masih menampilkan profil cache.
- [`storage.ts`](../src/lib/storage.ts) menyimpan `DB` pada
  `banggala_db_v1`; versi format ditentukan oleh `DB_VERSION` (saat ini `2`),
  terpisah dari nama kunci. `bacaBackup` memvalidasi backup v1/v2;
  `normalisasiDB` menangani migrasi data lama. Snapshot v2 yang sah tidak
  ditambahi data contoh.
- Backup JSON adalah snapshot perangkat. File tidak menyertakan outbox atau
  kredensial Supabase Auth. Backup lokal dapat berisi salt dan hash password.
  Kapasitas `localStorage` bergantung pada browser; kegagalan tulis cache
  dilaporkan. Payload RPC migrasi, reset, dan restore cloud dibatasi **4 MiB**.

## Keputusan dan alasan

| Keputusan | Alasan untuk dipertahankan |
| --- | --- |
| Saldo berasal dari mutasi | Penjualan, koreksi, dan laporan memakai riwayat yang sama. Memotong riwayat mengubah saldo. |
| Transaksi stok lewat RPC | Nomor, pemeriksaan stok, penjualan, dan mutasi terkait harus konsisten saat beberapa kasir mencatat bersamaan. |
| ID transaksi dibuat sebelum dikirim | Percobaan ulang harus merujuk transaksi yang sama; `catat_penjualan` dapat mengembalikan transaksi yang sudah ada untuk ID tersebut. |
| Antrean transaksi ditulis sebelum UI berubah | Pesan berhasil tidak boleh tampil jika perubahan belum masuk antrean perangkat. Penerimaan server diperiksa terpisah. |
| Antrean terikat akun pembuat | Pergantian sif tidak boleh mengubah identitas pengirim atau membuat antrean kasir lama memblokir refresh kasir baru. |
| Snapshot dijaga dengan sesi dan revisi | Respons yang terlambat tidak boleh mengganti perubahan lokal yang lebih baru atau dipakai setelah akun berganti. |
| Login terakhir menggantikan sesi perangkat | Registrasi mengikat `sesi_aktif` dan `sesi_mulai` ke sesi Supabase Auth; registrasi yang datang terlambat dari sesi lama ditolak. Perangkat offline memeriksa sesi saat mencoba menyinkronkan. |
| Logout otomatis setelah 15 menit diam | Perangkat kasir yang ditinggal tidak tetap terbuka. Waktu aktivitas disimpan di `localStorage` agar berlaku juga setelah aplikasi ditutup; logout menandai sesi berakhir agar tab lain di perangkat yang sama ikut keluar. |
| Mode Lokal memegang kunci browser | Satu tab memegang Web Lock sejak sebelum data dimuat sampai tab ditutup. Tab kedua tidak memuat atau menulis snapshot yang sama. |
| Restore mempertahankan urutan nomor penjualan | Counter dibangun ulang dari tanggal yang tertulis pada nomor penjualan, karena tanggal transaksi dapat dikoreksi. |
| Migrasi awal berbeda dari restore | `migrasi_data_awal` memeriksa cloud kosong di bawah kunci database. `ganti_semua_data` dipakai untuk penggantian yang disengaja. |
| Cache rusak tidak dibuat ulang otomatis | Kerusakan cache dan pemasangan pertama membutuhkan respons berbeda; data lama mungkin masih bisa dipulihkan. |
| Profil admin diubah di database sebelum Auth | Pengecekan minimal satu admin aktif perlu berjalan dengan perubahan profil yang dikunci; status login Auth adalah langkah terpisah yang bisa dicoba lagi. |

Rujukan operasional: [panduan kasir/admin](PANDUAN-OPERASIONAL.md) dan
[panduan Supabase/Vercel](../supabase/PANDUAN.md).

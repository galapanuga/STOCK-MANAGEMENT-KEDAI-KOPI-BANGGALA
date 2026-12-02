# Banggala Stock

Sistem pencatatan **stok bahan**, **menu & resep**, dan **penjualan** untuk
**Kedai Kopi Banggala**.

Aplikasi web untuk satu kedai, dengan dua mode:

1. **Mode Online (disarankan)** — Supabase Cloud (PostgreSQL + Auth + Realtime),
   dapat dipakai beberapa perangkat sekaligus dengan data stok yang sama.
2. **Mode Lokal** — tanpa konfigurasi apa pun; data tersimpan di browser
   perangkat (`localStorage`) dengan login PBKDF2. Mode ini tidak mengirim
   perubahan ke cloud saat internet kembali.

Mode online bisa mencatat sementara saat offline jika masih memiliki sesi yang
tersimpan. Perubahan masuk antrean perangkat dan dikirim menggunakan akun yang
membuatnya. Aplikasi fokus pada **stok**: penjualan mencatat item dan jumlah,
lalu memotong bahan sesuai resep. Aplikasi tidak mencatat harga, HPP, omzet,
laba, atau nilai inventaris.

## Dokumentasi

| Pembaca | Panduan |
| --- | --- |
| Kasir dan admin kedai | [Panduan operasional](docs/PANDUAN-OPERASIONAL.md): penjualan, mutasi, pergantian sif, konflik, akun, dan backup. |
| Pengembang | [Arsitektur](docs/ARSITEKTUR.md): alur data, aturan stok, sinkronisasi, dan alasan keputusan teknis. |
| Pengembang | [Panduan pengembangan](docs/PENGEMBANGAN.md): peta kode, alur perbaikan bug, penambahan fitur, dan pengujian. |
| Operator rilis | [Panduan Supabase dan Vercel](supabase/PANDUAN.md): setup, migrasi, sinkronisasi, rilis, dan status verifikasi. |

**Aplikasi:** [Banggala Stock di Vercel](https://stock-management-kedaikopibanggala.vercel.app).

---

## Fitur

| Modul | Deskripsi |
| --- | --- |
| **Multi-perangkat & realtime** | Data yang sama di semua perangkat; perubahan tampil otomatis via Supabase Realtime. |
| **Offline saat cloud terputus** | Cache browser untuk membuka data; transaksi masuk antrean IndexedDB dan dikirim saat koneksi serta sesi akun pemilik tersedia. |
| **PWA** | Bisa dipasang ke layar utama; buka build produksi saat online dan tunggu tanda **Siap dipakai offline**. |
| **Indikator koneksi** | Online / Offline (N tertunda) / Menyinkronkan / Mode Lokal, plus panel **Konflik**. |
| **Login** | Online: Supabase Auth (`username@banggala.local`) dan profil dengan RLS. Lokal: PBKDF2. Sesi ditutup otomatis setelah 15 menit tanpa aktivitas; satu akun cloud aktif di satu perangkat. |
| **Kelola staf** | Admin dapat menambah akun, ubah nama/role, menonaktifkan, dan reset password (via Edge Function). |
| **Dashboard** | Status buka/tutup kedai (WIB), ringkasan bahan/penjualan/mutasi hari ini, grafik 7 hari, restock, transaksi terbaru. |
| **Bahan & stok** | Tambah/ubah/arsip bahan; kategori & satuan kustom; stok minimum; status Aman/Menipis/Habis. |
| **Menu & resep** | Katalog menu + resep estimasi yang bisa diedit; menu tanpa resep tetap bisa dijual tetapi stok tidak terpotong dan diberi penanda. |
| **Penjualan** | Multi-item; metode bayar Tunai/QRIS; server menolak bila stok tidak cukup; nomor otomatis `PJ-YYYYMMDD-XXX`; admin bisa edit/hapus dan stok dihitung ulang. |
| **Mutasi stok** | Masuk/keluar manual; stok tidak boleh negatif. |
| **Laporan** | Periode preset/kustom, rekap bahan & menu, detail mutasi, ekspor CSV, cetak. |
| **Pengaturan & backup** | Identitas kedai, jam operasional, keamanan akun, backup/restore JSON, reset data, log aktivitas. |
| **Konten Website** | Admin cloud dapat menerbitkan teks, gambar, harga, dan menu favorit ke landing page. |

---

## Menjalankan Cepat

Prasyarat: **Node.js 22.12+** dan npm.

```bash
npm ci
npm run dev
```

Buka <http://localhost:5173>.

### Mode lokal (tanpa Supabase)

Biarkan `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY` tidak terisi. Pada
pemasangan lokal baru, login awal untuk data contoh:

| Username | Password | Role |
| --- | --- | --- |
| `admin` | `admin123` | Admin |

> Segera ganti password lewat **Pengaturan → Keamanan Akun**.
> Data lokal tersimpan di `localStorage` browser perangkat itu saja.

### Mode online (Supabase)

1. Buat proyek Supabase.
2. Jalankan [`supabase/schema.sql`](supabase/schema.sql) di SQL Editor.
3. Atur Auth (matikan sign up & konfirmasi email, set Site URL).
4. Buat admin pertama, lalu deploy Edge Function `admin-pengguna`.
5. Salin `.env.example` → `.env` dan isi:

```env
VITE_SUPABASE_URL=https://xxxxxxxxxxxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

6. Jalankan `npm run dev`, lalu login memakai akun cloud.

Detail langkah, migrasi data lokal, dan troubleshooting ada di
**[`supabase/PANDUAN.md`](supabase/PANDUAN.md)**.

---

## Hak Akses

Tabel berikut adalah hak akses **mode online** (ditegakkan server oleh RLS).
Mode lokal tetap berjalan tanpa Supabase dan menggunakan pemeriksaan aplikasi
lokal.

| Kemampuan | Admin | Staf |
| --- | :---: | :---: |
| Dashboard, stok, laporan | ✓ | ✓ |
| Catat stok masuk/keluar | ✓ | ✓ |
| Catat penjualan | ✓ | ✓ |
| Tambah/ubah bahan & menu | ✓ | – |
| Arsipkan bahan/menu | ✓ | – |
| Ubah/hapus mutasi manual | ✓ | – |
| Edit/hapus penjualan | ✓ | – |
| Kelola pengguna & reset password | ✓ | – |
| Pengaturan kedai, backup/pemulihan, migrasi, reset data | ✓ | – |

Pada mode online, aturan ini juga ditegakkan di server melalui RLS dan RPC.
Transaksi (`penjualan`, `mutasi`, counter nomor) **tidak dapat ditulis langsung**
oleh klien; semuanya lewat RPC yang memvalidasi stok dan identitas.

---

## Arsitektur Sinkronisasi

Di mode cloud, penjualan, mutasi, dan perubahan katalog dicatat ke antrean
IndexedDB sebelum tampilan diperbarui. Supabase mengonfirmasi transaksi stok
lewat RPC; perangkat lain menyegarkan data lewat Realtime. Detail startup,
konflik, dan pembaruan snapshot ada di
[panduan sinkronisasi](supabase/PANDUAN.md#10-cara-kerja-multi-perangkat--offline).

---

## Struktur Proyek

```
.
├─ .env.example                 # Template kredensial Supabase
├─ index.html                   # Meta PWA
├─ vite.config.ts               # Vite + PWA (manifest, precache, NetworkOnly Supabase)
├─ docs/PANDUAN-OPERASIONAL.md    # Panduan kasir dan admin
├─ qa-sementara.ts               # Cek regresi yang dijalankan npm test
├─ supabase/
│  ├─ schema.sql                # Tabel, RLS, RPC, trigger, realtime
│  ├─ PANDUAN.md                # Panduan setup online
│  └─ functions/
│     └─ admin-pengguna/
│        └─ index.ts            # Edge Function kelola akun staf
└─ src/
   ├─ main.tsx                  # Entry point + registrasi PWA
   ├─ App.tsx                   # HashRouter
   ├─ types.ts
   ├─ context/
   │  ├─ AuthContext.tsx        # Auth dual-mode, cache sesi, realtime, outbox
   │  ├─ DataContext.tsx        # Aksi data + RPC/outbox + konflik
   │  └─ ToastContext.tsx       # Notifikasi + penolakan server
   ├─ lib/
   │  ├─ supabase.ts            # Klien Supabase & deteksi mode
   │  ├─ cloudDb.ts             # Mapper snake_case ↔ camelCase + snapshot
   │  ├─ rpc.ts                 # Wrapper RPC + pemetaan error Indonesia
   │  ├─ outboxQueue.ts         # Antrean IndexedDB, retry, konflik
   │  ├─ sinkron.ts             # Orkestrasi startup & sinkronisasi
   │  ├─ peristiwa.ts           # Event bus sinkronisasi
   │  ├─ edgeAdmin.ts           # Klien Edge Function admin
   │  ├─ seed.ts                # Data awal
   │  ├─ storage.ts             # Cache localStorage + normalisasi
   │  ├─ auth.ts                # PBKDF2 (mode lokal)
   │  ├─ stock.ts               # Perhitungan stok
   │  ├─ menu.ts                # Resep & ketersediaan bahan
   │  ├─ operasional.ts         # Jam operasional kedai
   │  ├─ dataAwal.ts            # Katalog menu & bahan bawaan
   │  ├─ format.ts              # Format angka & tanggal Indonesia
   │  ├─ csv.ts                 # Ekspor CSV/JSON
   │  └─ id.ts                  # Generator ID
   ├─ components/
   │  ├─ Layout.tsx
   │  ├─ StatusKoneksi.tsx      # Status online/offline + panel konflik
   │  ├─ PembaruanAplikasi.tsx  # Prompt versi baru & siap offline
   │  ├─ ProtectedRoute.tsx
   │  ├─ Icons.tsx
   │  └─ ui/
   └─ pages/
      ├─ LoginPage.tsx
      ├─ DashboardPage.tsx
      ├─ BahanPage.tsx
      ├─ MenuPage.tsx
      ├─ PenjualanPage.tsx
      ├─ MutasiPage.tsx
      ├─ LaporanPage.tsx
      ├─ PenggunaPage.tsx
      └─ PengaturanPage.tsx
```

---

## Perintah

```bash
npm run dev        # server pengembangan (PWA nonaktif)
npm run typecheck  # cek TypeScript
npm test           # jalankan cek regresi
npm run build      # typecheck + build produksi (dist + service worker)
npm run preview    # pratinjau hasil build (PWA aktif)
```

---

## Catatan Keamanan

- **anon key** memang publik; keamanan data dijaga oleh RLS ketat.
- **service_role key** hanya ada di Edge Function, tidak pernah dikirim ke browser.
- Pada mode cloud, kredensial dikelola Supabase Auth; tabel `profiles` tidak
  memuat hash password. Backup aplikasi di mode lokal dapat memuat salt dan
  hash password akun, sehingga file backup perlu disimpan dengan akses terbatas.
- Profil nonaktif ditolak untuk operasi bisnis di server. Perangkat yang
  terhubung dapat menerima perubahan profil lewat Realtime; perangkat offline
  tidak langsung mengetahui perubahan akun.
- Login cloud mendaftarkan penanda sesi perangkat di `profiles.sesi_aktif`.
  Login terakhir menggantikan sesi sebelumnya; perangkat lama berhenti saat
  menerima perubahan atau saat mencoba mengirim antrean. Pembatasan ini tidak
  berlaku untuk Mode Lokal yang akunnya terpisah di setiap browser.

---

## Lisensi

Internal — Kedai Kopi Banggala.

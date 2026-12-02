# Panduan Supabase dan Vercel — Banggala Stock

Panduan ini menjelaskan cara menyiapkan **mode online multi-perangkat** dengan
**Supabase Cloud** + **Vercel**. Aplikasi tetap bisa berjalan **tanpa Supabase**
(mode lokal), tetapi mode online dibutuhkan untuk:

- login staf dari beberapa perangkat,
- stok yang sama di semua perangkat (real-time),
- kelola akun cloud dari dalam aplikasi.

Untuk pemasangan baru, ikuti langkah 1–8. Untuk proyek yang sudah berjalan,
ikuti [urutan pembaruan](#81-pembaruan-proyek-yang-sudah-berjalan).
Langkah penggunaan harian ada di [Panduan Operasional](../docs/PANDUAN-OPERASIONAL.md).

---

## 0. Ringkasan Arsitektur

| Bagian | Teknologi | Catatan |
| --- | --- | --- |
| Frontend | React + TypeScript + Vite + Tailwind | PWA di Vercel; service worker tidak menyimpan respons Supabase |
| Login | Supabase Auth | Email sintetis `username@banggala.local` |
| Profil & role | tabel `profiles` | Kredensial dikelola Supabase Auth |
| Data bisnis | PostgreSQL + RLS ketat | Bahan, menu, penjualan, mutasi, log |
| Transaksi | RPC `security definer` | Nomor penjualan & validasi stok atomik di server |
| Kelola staf | Edge Function `admin-pengguna` | Memakai service role, hanya admin |
| Offline | IndexedDB outbox + cache localStorage | Antrean per akun; konflik dipertahankan untuk ditinjau |
| Realtime | Supabase Realtime | Perubahan tampil di perangkat lain |

---

## 1. Prasyarat

- Akun [Supabase](https://supabase.com) (tier gratis cukup).
- Akun [Vercel](https://vercel.com) yang terhubung ke repositori GitHub
  `STOCK-MANAGEMENT-KEDAI-KOPI-BANGGALA`.
- **Node.js 22.12+** dan npm untuk menjalankan/membangun aplikasi secara lokal.
- [Supabase CLI](https://supabase.com/docs/guides/local-development/cli/getting-started)
  untuk deploy Edge Function dari terminal. Contoh perintah di bawah memakai
  `npx supabase`.

---

## 2. Buat Proyek Supabase

1. Masuk ke [supabase.com/dashboard](https://supabase.com/dashboard).
2. **New project** → isi:
   - **Name:** `banggala-stock`
   - **Database Password:** simpan di tempat aman (tidak dipakai aplikasi).
   - **Region:** `Southeast Asia (Singapore)` (terdekat).
3. Tunggu hingga proyek selesai disiapkan (± 2 menit).
4. Catat dari **Project Settings → API**:
   - **Project URL** → `https://xxxx.supabase.co`
   - **anon public key** → kunci panjang `eyJ...`

> Jangan pernah memakai **service_role key** di frontend atau di Vercel.
> service_role hanya dipakai di dalam Edge Function (sudah diset otomatis oleh
> Supabase).

---

## 3. Jalankan Skema Database

### Konten Website

Untuk proyek baru maupun upgrade, jalankan [`konten-web.sql`](konten-web.sql)
setelah [`schema.sql`](schema.sql). Uji dulu di staging dengan akun admin,
akun staf, dan akses tanpa login. Atur `SUPABASE_URL` serta
`SUPABASE_ANON_KEY` pada project Vercel landing page ke project Supabase
yang sama dengan Banggala Stock. Gunakan URL dan key publik yang juga
dipakai oleh `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY`.

Pastikan tabel `menu`, `pengaturan`, dan `konten_web` tetap tidak dapat dibaca
anon. Panggil `GET /rest/v1/rpc/konten_website_publik` menggunakan key publik:
hasil sebelum publikasi pertama adalah `null`; setelah publikasi hasilnya
terdiri dari `teks`, `menu`, dan `info`, tanpa resep. Website memakai konten
bawaan sampai publikasi pertama. Setelah verifikasi staging dan persetujuan
rilis, jalankan migrasi produksi sebelum deploy kedua aplikasi.

1. Buka **SQL Editor** di dashboard Supabase.
2. Buka file [`schema.sql`](./schema.sql) dari repositori ini.
3. Salin **seluruh** isinya, tempel ke SQL Editor, lalu klik **Run**.
4. Pastikan tidak ada error. Skema ini membuat:
   - tabel `profiles`, `pengaturan`, `bahan`, `menu`, `penjualan`, `mutasi`,
     `log_aktivitas`, `penjualan_counter`;
   - RLS dan grant yang ketat;
   - RPC: `catat_penjualan`, `ubah_penjualan`, `hapus_penjualan`,
     `catat_mutasi`, `ubah_mutasi`, `hapus_mutasi`, `ganti_semua_data`,
      `migrasi_data_awal`, `catat_ganti_password`, `banggala_daftarkan_sesi`;
    - fungsi `banggala_ubah_profil_admin` untuk Edge Function, dengan hak
      eksekusi bagi `service_role`;
   - trigger profil otomatis dari `auth.users`;
   - publikasi Realtime.

> **Peringatan:** skema ini menghapus tabel lama bernama `pengguna` bila ada.
> Jangan jalankan pada proyek yang sudah berisi data produksi tanpa backup.

Untuk memverifikasi, jalankan di SQL Editor:

```sql
select tablename, policyname, cmd
from pg_policies
where schemaname = 'public'
order by tablename, policyname;
```

---

## 4. Konfigurasi Supabase Auth

Buka **Authentication** di dashboard.

### 4.1 Matikan pendaftaran publik

- **Sign In / Providers → Email**: matikan **Enable sign ups**
  (atau **Authentication → Settings → Allow new users to sign up** → OFF).

Akun hanya dibuat oleh admin melalui aplikasi. Ini mencegah orang luar membuat
akun sendiri.

### 4.2 Matikan konfirmasi email

- **Sign In / Providers → Email → Confirm email** → **OFF**.

Email akun bersifat sintetis (`@banggala.local`) dan tidak bisa menerima pesan.
Akun yang dibuat lewat Edge Function sudah otomatis dikonfirmasi
(`email_confirm: true`).

### 4.3 Atur URL aplikasi

- **Authentication → URL Configuration**:
  - **Site URL:** `https://<domain-vercel-anda>`
  - **Redirect URLs:** tambahkan `https://<domain-vercel-anda>/**`
  - Untuk pengembangan lokal, tambahkan juga `http://localhost:5173/**`.

### 4.4 Password minimal

- **Authentication → Settings → Password strength**: minimal **6 karakter**
  (sesuai validasi aplikasi dan Edge Function).

---

## 5. Buat Admin Pertama

Admin pertama harus dibuat manual sekali, karena Edge Function hanya bisa
dipanggil oleh admin yang sudah ada.

1. Buka **Authentication → Users → Add user → Create new user**.
2. Isi:
   - **Email:** `admin@banggala.local`
   - **Password:** password kuat pilihan Anda (min. 6 karakter).
   - **Auto Confirm User:** aktif.
3. Klik **Create user**.
4. Trigger `on_auth_user_created` otomatis membuat baris di `profiles` dengan
   username `admin` dan role `staf`.
5. Naikkan menjadi admin lewat **SQL Editor**:

```sql
update profiles
set nama = 'Admin Banggala',
    role = 'admin',
    aktif = true
where username = 'admin';
```

6. Cek hasilnya:

```sql
select id, username, nama, role, aktif from profiles;
```

**Login aplikasi memakai username, bukan email.** Untuk akun di atas:
username `admin`, email `admin@banggala.local`.

> Bila Anda memakai email lokal lain, misalnya `pemilik@banggala.local`,
> username login adalah `pemilik`.

---

## 6. Deploy Edge Function `admin-pengguna`

Edge Function ini menangani pembuatan akun, ubah profil/role, menonaktifkan akun,
dan reset password. Service role key tidak pernah dikirim ke browser.

### 6.1 Lewat Supabase CLI (disarankan)

```bash
npx supabase login
npx supabase link --project-ref <PROJECT_REF>
npx supabase functions deploy admin-pengguna
```

`<PROJECT_REF>` adalah bagian sebelum `.supabase.co` pada Project URL.

Supabase otomatis menyediakan variabel berikut di dalam function:

- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`

Tidak perlu menyetel secret tambahan. Bila ingin memastikan:

```bash
npx supabase secrets list
```

### 6.2 Lewat Dashboard (alternatif)

1. **Edge Functions → Deploy a new function**.
2. Nama: `admin-pengguna`.
3. Tempel isi file [`functions/admin-pengguna/index.ts`](./functions/admin-pengguna/index.ts).
4. Deploy.
5. Biarkan **Verify JWT** aktif (default). Function tetap memeriksa role admin
   sendiri.

### 6.3 Uji cepat

Dari aplikasi (setelah login sebagai admin), buka **Pengguna**. Bila daftar
pengguna muncul, Edge Function sudah aktif. Bila muncul error 401/403, periksa
langkah 5 (role admin) dan sesi login.

---

## 7. Siapkan File `.env` Lokal

```bash
cp .env.example .env
```

Isi `.env`:

```env
VITE_SUPABASE_URL=https://xxxxxxxxxxxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

Lalu:

```bash
npm ci
npm run dev
```

Buka <http://localhost:5173> dan login dengan akun admin dari langkah 5.

> `.env` **jangan di-commit** (sudah masuk `.gitignore`).
> Bila `.env` kosong atau tidak ada, aplikasi otomatis memakai mode lokal
> (`admin` / `admin123`).

---

## 8. Deploy ke Vercel

1. Buka [vercel.com/new](https://vercel.com/new), impor repositori GitHub
   `STOCK-MANAGEMENT-KEDAI-KOPI-BANGGALA`.
2. Konfigurasi:
   - **Framework Preset:** Vite
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
   - **Install Command:** `npm ci`
3. **Environment Variables** untuk tiap lingkungan. Gunakan proyek Supabase
   staging untuk Preview/Development yang dipakai menguji operasi data:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
4. Klik **Deploy**.
5. Setelah dapat domain, kembali ke langkah **4.3** dan ganti **Site URL**
   Supabase ke domain Vercel tersebut.
6. Deploy ulang bila Anda mengubah environment variable (nilai `VITE_*`
   ditanam saat build).

> Aplikasi memakai `HashRouter` (`/#/...`), jadi tidak perlu rewrite khusus.
> Service worker hanya aktif di build produksi, bukan `npm run dev`.

### 8.1 Pembaruan proyek yang sudah berjalan

1. **Uji di staging.** Jalankan `npm run typecheck`, `npm test`,
   `npm run build`, dan `deno check supabase/functions/admin-pengguna/index.ts`
   dari akar repositori. Jalankan pengujian end-to-end pada [checklist](#14-checklist-go-live)
   dengan data uji.
2. **Siapkan produksi.** Jadwalkan jeda pencatatan, selesaikan antrean dan
   konflik di setiap perangkat, dan buat backup sebelum mengubah skema.
   Periksa perubahan SQL terhadap skema yang terpasang, termasuk bagian yang
   menghapus tabel lama `pengguna` bila ada.
3. **Terapkan SQL dan grant lebih dulu.** Jalankan `supabase/schema.sql` agar
   kolom `penjualan.metode_bayar`, constraint `penjualan_metode_bayar_check`,
   kolom `profiles.sesi_aktif`, fungsi `banggala_daftarkan_sesi` beserta
   grant-nya, serta definisi `catat_penjualan`/`ubah_penjualan` dengan
   `p_metode_bayar` terpasang. Untuk kode pada `e3a1025`, pastikan juga definisi
   terbaru `ganti_semua_data`, `migrasi_data_awal`,
   `banggala_ubah_profil_admin` beserta grant, serta indeks
   `idx_penjualan_tanggal_id` dan `idx_mutasi_tanggal_id` tersedia.
4. **Deploy `admin-pengguna`, lalu frontend.** Jika Vercel otomatis merilis
   perubahan `main`, selesaikan langkah backend sebelum memicu rilis frontend
   yang bergantung padanya.
5. **Verifikasi.** Pastikan deployment menunjuk ke proyek yang benar,
   periksa fungsi/grant/indeks di database, lalu tes login dan pembacaan data
   dengan akun admin dan staf. Buka **Pengguna** sebagai admin untuk memeriksa
   pemanggilan Edge Function. Gunakan staging untuk tes reset, pemulihan,
   migrasi ulang, dan perubahan akun serentak.

---

## 9. Migrasi Data Lokal ke Cloud

Gunakan ini bila Anda sudah memakai aplikasi dalam mode lokal dan ingin
memindahkan data ke cloud.

**Sebelum mulai:**

1. Buka **Pengaturan → Data & Backup → Unduh Backup JSON** di mode lokal.
2. Pastikan cloud belum berisi data operasional. Akun admin boleh sudah ada.
   Terapkan `migrasi_data_awal` terlebih dahulu. Fungsi memeriksa kekosongan
   setelah mengunci tabel dan menolak migrasi jika cloud terisi, tanpa
   mengganti data. Jangan buat transaksi uji di cloud tujuan sebelum migrasi.
3. Pastikan akun admin cloud sudah dibuat (langkah 5) dan username-nya diingat.

**Langkah migrasi:**

1. Isi `.env` (langkah 7) dan jalankan aplikasi pada **URL, browser, dan profil
   browser yang sama** dengan instalasi lokal agar cache yang lama terbaca.
   Jika pindah domain/perangkat, cache lokal tidak ikut berpindah.
2. Login dengan **akun cloud** (bukan akun lokal).
3. Buka **Pengaturan → Data & Backup**.
4. Pastikan jumlah bahan, menu, penjualan, dan mutasi sesuai data sumber pada
   dialog konfirmasi. Klik **Mulai Migrasi** dan tunggu pesan berhasil.
5. Login dari perangkat lain dan cocokkan katalog, saldo stok, dan riwayat
   dengan data sumber.

**Yang ikut dimigrasikan:** pengaturan kedai, bahan, menu & resep, penjualan,
mutasi, dan log aktivitas.
**Yang tidak ikut:** akun/password lokal. Akun cloud dikelola lewat halaman
**Pengguna**.

> Jika cache sumber tidak tersedia, gunakan file JSON yang sudah disimpan.
> **Pulihkan backup** di mode cloud adalah operasi penggantian data terpisah.
> Periksa proyek tujuan dan dampaknya sebelum mengonfirmasi; akun cloud tetap.

---

## 10. Cara Kerja Multi-Perangkat & Offline

### Startup

1. Aplikasi membaca cache `localStorage` dan memulihkan sesi/profil. Cache
   yang tidak terbaca menghentikan startup tanpa ditimpa data contoh.
2. Saat sesi cloud tersedia, aplikasi mencoba mengirim perubahan milik akun
   aktif dari antrean `IndexedDB`.
3. Snapshot cloud dapat dimuat jika akun ini tidak memiliki perubahan
   tertunda selain konflik. Antrean milik kasir sebelumnya tidak menghalangi
   refresh akun lain. Snapshot yang selesai setelah data lokal berubah
   ditolak dan sinkronisasi dicoba kembali.
4. Riwayat penjualan dan mutasi diambil bertahap, dengan urutan tanggal turun
   dan ID naik. Stok menggunakan seluruh riwayat mutasi; log aktivitas yang
   dimuat dari cloud dibatasi pada 200 entri terbaru.

### Saat online

- Penjualan/mutasi masuk antrean perangkat sebelum tampil di aplikasi, bahkan
  saat koneksi tersedia. Server menentukan nomor final penjualan dan
  memvalidasi stok secara atomik lewat RPC.
- Jika server menolak (mis. stok habis karena perangkat lain lebih dulu),
  transaksi **tidak dihapus**. Muncul toast penolakan dan item masuk daftar
  **Konflik** di navbar.
- Perubahan data tampil di perangkat lain lewat Realtime.

### Saat offline

- Login baru tidak bisa (butuh internet), tetapi **sesi yang tersimpan tetap
  bisa membuka aplikasi** dan mencatat transaksi.
- Penjualan/mutasi masuk outbox dan otomatis dikirim saat internet pulih.
- Badge navbar: **Offline (N Tertunda)**.
- PWA: buka build produksi saat online dan tunggu tanda **Siap dipakai
  offline** sebelum mengandalkan akses tanpa koneksi.

### Menyelesaikan konflik

1. Klik badge **Konflik** di navbar.
2. Baca pesan (mis. stok tidak cukup di server).
3. Pilih:
   - **Coba lagi** (pemilik entri, online) — kirim ulang setelah penyebab
     penolakan diselesaikan, atau
   - **Buang** (admin aktif, online) — hapus salinan antrean setelah
     memeriksa apakah transaksi batal atau sudah tercatat.

> Hanya akun pemilik entri yang bisa mengirim ulang. Hanya admin aktif yang
> online yang bisa membuang entri konflik setelah konfirmasi. Entri lama tanpa
> pemilik tetap terlihat di panel Konflik dan tidak dikirim otomatis.
> Sebelum memperbarui aplikasi, kosongkan antrean tiap perangkat. Jangan ganti
> akun atau hapus data browser sebelum antrean akun lama tersinkron.

---

## 11. Hak Akses (RLS)

| Aksi | Admin | Staf |
| --- | :---: | :---: |
| Baca bahan, menu, penjualan, mutasi | ✓ | ✓ |
| Catat penjualan | ✓ | ✓ |
| Catat mutasi masuk/keluar | ✓ | ✓ |
| Tambah/ubah/arsip bahan & menu | ✓ | – |
| Ubah/hapus penjualan | ✓ | – |
| Ubah/hapus mutasi manual | ✓ | – |
| Kelola pengguna & reset password | ✓ | – |
| Pengaturan kedai, backup/pemulihan, migrasi, reset data | ✓ | – |
| Baca profil staf lain | ✓ | – (hanya profil sendiri) |

Staf **tidak bisa** menulis langsung ke tabel `penjualan`, `mutasi`, atau
`penjualan_counter`; semuanya lewat RPC yang memeriksa identitas dan stok.

Verifikasi cepat di SQL Editor:

```sql
-- Tidak boleh ada policy INSERT/UPDATE/DELETE langsung pada penjualan/mutasi
select tablename, policyname, cmd
from pg_policies
where schemaname = 'public' and tablename in ('penjualan', 'mutasi');
```

---

## 12. Rutinitas Operasional

- Unduh **backup JSON** setelah data perangkat admin tersinkron. Backup
  aplikasi berasal dari snapshot perangkat, tidak mencakup outbox IndexedDB
  atau kredensial Supabase Auth, dan bukan backup penuh database.
- Penggantian data cloud (migrasi, pemulihan, dan reset) memakai satu transaksi.
  Aplikasi menolak payload RPC di atas **4 MiB** tanpa mengubah data cloud.
  Backup yang lebih besar perlu dipulihkan oleh admin database.
- Pemulihan memerlukan backup lengkap dengan versi yang didukung (v1 atau v2).
  Daftar kosong tetap sah, tetapi bagian yang hilang ditolak. Backup v2 dipulihkan
  tanpa menambahkan katalog atau stok contoh. Untuk proyek yang sudah berjalan,
  uji dan terapkan definisi terbaru `ganti_semua_data` dari `schema.sql` agar
  snapshot yang tidak lengkap juga ditolak oleh database.
- Pemeriksaan antrean untuk migrasi, restore, dan reset hanya mencakup
  perangkat yang menjalankan operasi. Selesaikan juga antrean perangkat lain
  agar transaksi lama tidak terkirim setelah data diganti.
- Perubahan profil melalui `banggala_ubah_profil_admin` dikunci di database
  untuk menjaga minimal satu admin aktif. Perubahan status login di Supabase
  Auth dilakukan setelah profil tersimpan. Jika langkah Auth gagal dan aplikasi
  melaporkan pesan tersebut, ulangi penyimpanan status melalui **Pengguna**.
  Perangkat offline mungkin masih memakai profil cache; perubahan izin
  diperiksa kembali di server saat perangkat mengakses cloud.
- Login cloud menulis `profiles.sesi_aktif` lewat `banggala_daftarkan_sesi`.
  Login terakhir menggantikan penanda sesi perangkat sebelumnya. Perangkat lama
  yang online keluar setelah menerima perubahan Realtime; perangkat offline
  baru mengetahuinya saat mencoba mengirim antrean. Perangkat yang belum
  memiliki penanda sesi lokal tetap dapat memakai akun sampai akun itu login di
  perangkat lain. Untuk memaksa semua perangkat akun keluar, isi kolom dengan
  nilai acak agar tidak ada perangkat yang cocok:
  `update profiles set sesi_aktif = gen_random_uuid()::text where username = 'nama_kasir';`

Untuk langkah admin di layar, lihat
[Panduan Operasional](../docs/PANDUAN-OPERASIONAL.md#admin).

---

## 13. Troubleshooting

| Gejala | Kemungkinan penyebab | Solusi |
| --- | --- | --- |
| Login selalu "Username atau password salah" | Akun tidak ada / email bukan `username@banggala.local` | Buat akun di **Authentication → Users** atau lewat menu **Pengguna** |
| Login berhasil tetapi data kosong | Cloud belum diisi atau aplikasi mengarah ke proyek lain | Cek proyek tujuan; migrasikan data lokal hanya bila cloud kosong dan ada data sumber |
| "Akun ini sedang dinonaktifkan" | Profil nonaktif atau akses Auth diblokir | Minta admin memeriksa status profil dan login lewat **Pengguna** |
| Error `row-level security policy` | Sesi, peran, atau status profil tidak mengizinkan tindakan | Cek role/status akun yang dipakai dan kebijakan untuk tabel terkait |
| Halaman **Pengguna** error 401/403 | Token tidak valid atau akun bukan admin aktif | Periksa sesi login, profil admin, proyek tujuan, dan log `admin-pengguna` |
| Data tidak muncul di perangkat lain | Antrean, koneksi, atau Realtime bermasalah | Periksa **Tertunda** dan **Konflik** pada perangkat asal, lalu cek publikasi Realtime |
| Transaksi tertahan di **Konflik** | Stok server tidak cukup atau data master berubah | [Tinjau konflik](#menyelesaikan-konflik) sebelum mengirim ulang atau membuang salinan |
| Aplikasi tidak bisa dibuka offline | Build produksi belum siap offline atau sesi cloud belum tersimpan | Buka build produksi dan login saat online; tunggu tanda **Siap dipakai offline** |
| **Data gagal dimuat** | Cache browser tidak terbaca | Pertahankan data situs dan ikuti langkah di bawah |
| Perubahan `.env` tidak berefek di Vercel | Env var ditanam saat build | Deploy ulang setelah mengubah env |
| Badge tetap "Mode Lokal" | Variabel Supabase belum diisi atau masih placeholder | Periksa `.env`, restart dev server / redeploy |

### Cache browser tidak terbaca

1. Pertahankan perangkat, URL, dan profil browser yang bermasalah. Jangan
   hapus penyimpanan situs atau mengganti cache dengan data contoh.
2. Di DevTools, buka **Application → Local Storage** untuk URL aplikasi dan
   salin nilai `banggala_db_v1` apa adanya ke file privat. Nilai yang rusak
   belum tentu bisa dipakai sebagai backup. Jangan salin token sesi.
3. Periksa juga **IndexedDB → banggala_outbox_db → outbox** pada perangkat itu.
   File JSON cache tidak mencakup antrean; jangan menimpa atau menghapusnya.
   Cocokkan data yang sudah masuk cloud dari perangkat lain sebelum memilih
   pemulihan.
4. Gunakan backup JSON yang valid bila diperlukan dan uji pemulihan secara
   terpisah. Untuk mode lokal, pastikan salinan memiliki admin aktif dan
   password yang masih diketahui. Perlakukan salinan cache sebagai data sensitif.

### Cek cepat koneksi & skema

```sql
-- 1. Profil & role
select id, username, role, aktif from profiles order by created_at;

-- 2. Apakah RPC ada?
select proname from pg_proc
where pronamespace = 'public'::regnamespace
  and proname in ('catat_penjualan','ubah_penjualan','hapus_penjualan',
                  'catat_mutasi','ubah_mutasi','hapus_mutasi',
                  'ganti_semua_data','migrasi_data_awal',
                  'banggala_ubah_profil_admin','catat_ganti_password',
                  'banggala_daftarkan_sesi');

-- 3. Publikasi realtime
select schemaname, tablename
from pg_publication_tables
where pubname = 'supabase_realtime';

-- 4. Indeks paginasi riwayat
select tablename, indexname
from pg_indexes
where schemaname = 'public'
  and indexname in ('idx_penjualan_tanggal_id', 'idx_mutasi_tanggal_id');

-- 5. Periksa grant EXECUTE untuk service_role, bukan PUBLIC/anon/authenticated
select grantee, privilege_type
from information_schema.routine_privileges
where routine_schema = 'public'
  and routine_name = 'banggala_ubah_profil_admin';
```

---

## 14. Checklist Go-Live

- [ ] Proyek Supabase dibuat, region Singapore.
- [ ] `schema.sql` dijalankan tanpa error.
- [ ] Sign up publik dimatikan; konfirmasi email dimatikan.
- [ ] Site URL & Redirect URL mengarah ke domain Vercel.
- [ ] Admin pertama dibuat dan `role = 'admin'`.
- [ ] Edge Function `admin-pengguna` berhasil dideploy.
- [ ] `.env` lokal terisi; login cloud berhasil.
- [ ] Environment Variables Vercel diisi; build sukses.
- [ ] Migrasi data lokal selesai (bila ada data lama).
- [ ] Uji: catat penjualan di perangkat A → muncul di perangkat B.
- [ ] Uji: matikan internet perangkat A → catat penjualan → nyalakan → tersinkron.
- [ ] Uji di staging: sisakan antrean milik kasir A, masuk sebagai kasir B
  di perangkat yang sama, lalu pastikan B dapat menyegarkan cloud tanpa
  mengirim antrean A. Masuk kembali sebagai A untuk mengirim antreannya.
- [ ] Uji di staging: buat konflik stok pada dua perangkat; periksa retry
  oleh pemilik dan pembuangan entri oleh admin aktif.
- [ ] Uji: staf tidak bisa membuka halaman Pengguna/Pengaturan.
- [ ] Uji di staging: perubahan role/status admin secara serentak, sesi lama
  setelah penonaktifan/reset password, dan penolakan akses staf ke aksi admin.
- [ ] Uji di staging: migrasi pertama berhasil, percobaan ulang ditolak
  tanpa perubahan, dan backup valid berhasil dipulihkan sesuai isinya.
- [ ] Backup JSON pertama diunduh dan disimpan.

---

## 15. Struktur Folder Supabase

```
supabase/
├─ schema.sql                    # Skema + RLS + RPC + Realtime
├─ PANDUAN.md                    # Dokumen ini
└─ functions/
   └─ admin-pengguna/
      └─ index.ts                # Edge Function kelola akun staf
```

## 16. Status verifikasi

Catatan berikut merujuk pada kode commit `e3a1025` dan hasil pemeriksaan saat
rilis tersebut.

| Lingkup | Hasil |
| --- | --- |
| Proyek lokal | `npm run typecheck`, `npm test` (**847 cek**), dan `npm run build` lulus. |
| Edge Function | `deno check supabase/functions/admin-pengguna/index.ts` lulus; pemeriksaan ini hanya memeriksa kode, bukan pemanggilan fungsi yang dideploy. |
| PostgreSQL sementara (PGlite) | Pemasangan skema, migrasi pertama, penolakan migrasi ulang/restore tidak lengkap, pembatasan izin fungsi perubahan profil, dan pemeliharaan satu admin aktif pada operasi berurutan lulus. |
| Frontend produksi | Vercel merespons HTTP 200; bundle yang diperiksa memuat `migrasi_data_awal` dan pesan perlindungan cache. |
| Backend produksi dan staging | Versi SQL, grant, indeks, dan Edge Function yang terpasang di produksi belum dikonfirmasi. Uji staging dua perangkat, perubahan admin serentak, dan pencabutan akses sesi lama masih perlu dilakukan. |

Badge **Online** atau halaman Vercel yang dapat dibuka belum cukup untuk
memastikan fungsi dan izin backend sudah sesuai dengan kode saat ini.

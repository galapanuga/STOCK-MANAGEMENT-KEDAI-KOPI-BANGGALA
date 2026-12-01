# Instruksi proyek Banggala Stock

## Batas produksi dan data

- Minta persetujuan eksplisit sebelum deploy ke Vercel/Supabase atau
  menjalankan SQL yang mengubah data, skema, atau izin di produksi. Uji di
  staging lebih dulu dan ikuti [urutan rilis](supabase/PANDUAN.md#81-pembaruan-proyek-yang-sudah-berjalan).
- Jangan gunakan data produksi sebagai data uji atau melonggarkan RLS/grant
  untuk mengatasi masalah akses.
- Jangan commit `.env`, kunci, atau kredensial. Gunakan placeholder di
  `.env.example`.

## Baca dulu sebelum mengubah kontrak data

Baca [panduan perubahan kontrak](docs/PENGEMBANGAN.md#perubahan-kontrak-yang-perlu-perhatian)
sebelum mengubah berkas berikut:

| Berkas | Yang harus dipertahankan atau diperiksa |
| --- | --- |
| `src/lib/storage.ts` | Pastikan data lokal dan backup lama tetap bisa dibaca atau dimigrasikan saat format atau `DB_VERSION` berubah. Lihat [Arsitektur](docs/ARSITEKTUR.md#izin-pemulihan-dan-batas-data). |
| `src/lib/outboxQueue.ts`, `src/lib/cloudDb.ts`, `src/lib/sinkron.ts` | Jaga kompatibilitas entri antrean dari build lama. Pertahankan pemilik dan ID transaksi saat retry. |
| `supabase/schema.sql` | Uji skema baru dan upgrade. Untuk perubahan tabel atau RPC, periksa grant, RLS pada tabel terkait, dan publikasi Realtime bila data perlu disinkronkan. |

## Konvensi kode

- Gunakan bahasa Indonesia untuk teks UI, pesan kesalahan, komentar, dan
  istilah domain seperti `bahan` dan `mutasi`. Ikuti penamaan modul sekitar.
- Ikuti struktur yang ada: halaman di `src/pages`, komponen bersama di
  `src/components`, primitif UI di `src/components/ui`, logika domain di
  `src/lib`, state bersama di `src/context`, dan tipe bersama di `src/types.ts`.
- Utamakan kode dan dependensi yang sudah ada. Jelaskan alasannya dan minta
  persetujuan sebelum menambah dependensi baru.

## Dokumentasi adalah bagian dari perubahan

Saat menambah fitur atau memperbaiki bug, baca panduan yang terkait. Jika
perubahan memengaruhi perilaku, kontrak data, atau cara mengoperasikan proyek,
perbarui dokumentasi yang terdampak dalam perubahan yang sama.

| Perubahan | Dokumen |
| --- | --- |
| Alur, menu, atau istilah untuk kasir/admin | [Panduan operasional](docs/PANDUAN-OPERASIONAL.md) |
| Model data, sinkronisasi, izin, atau batas sistem | [Arsitektur](docs/ARSITEKTUR.md) |
| Struktur kode, cara pengembangan, atau pengujian | [Panduan pengembangan](docs/PENGEMBANGAN.md) |
| SQL, Edge Function, variabel lingkungan, atau deployment | [Panduan Supabase dan Vercel](supabase/PANDUAN.md) |
| Ringkasan fitur, prasyarat, atau perintah utama | [README](README.md) |

Gunakan bahasa Indonesia dan label yang sama dengan aplikasi. Tautkan ke
panduan yang sudah ada jika penjelasannya tidak perlu diulang. Refactor internal
yang tidak mengubah isi panduan cukup dilaporkan sebagai tidak berdampak pada
dokumentasi.

## Verifikasi sebelum selesai

- Untuk perubahan kode aplikasi, jalankan `npm run typecheck`, `npm test`,
  dan `npm run build`. Tambahkan cek regresi di `qa-sementara.ts` jika
  perubahan logika memerlukan regresi yang belum tercakup. Jangan menghapus
  atau melemahkan cek hanya agar pengujian lulus.
- Jika Edge Function berubah, jalankan
  `deno check supabase/functions/admin-pengguna/index.ts`.
- Untuk fitur baru atau perubahan dokumentasi, jalankan `npm run docs:check`.
  Sebutkan dokumen yang diperbarui dan hasil verifikasi pada ringkasan akhir.

## Git

- Buat commit dengan satu tujuan. Ikuti gaya judul berbahasa Inggris di repo
  (`feat:`, `fix:`, `docs:`, `chore:`).
- Minta persetujuan sebelum push, force-push, atau menulis ulang commit
  yang sudah di-push.

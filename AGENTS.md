# Instruksi proyek Banggala Stock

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
  perubahan logika memerlukan regresi yang belum tercakup.
- Jika Edge Function berubah, jalankan
  `deno check supabase/functions/admin-pengguna/index.ts`.
- Untuk fitur baru atau perubahan dokumentasi, jalankan `npm run docs:check`.
  Sebutkan dokumen yang diperbarui dan hasil verifikasi pada ringkasan akhir.

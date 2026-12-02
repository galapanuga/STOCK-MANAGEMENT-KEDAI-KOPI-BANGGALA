# Panduan Operasional Banggala Stock

Panduan ini untuk kasir dan admin Kedai Kopi Banggala. Buka
[Banggala Stock](https://stock-management-kedaikopibanggala.vercel.app) dan
masuk dengan **username** akun Anda.

- [Kasir: penjualan, mutasi, dan pemeriksaan stok](#kasir)
- [Pergantian sif dan transaksi offline](#pergantian-sif-dan-transaksi-offline)
- [Admin: katalog, akun, dan pemulihan data](#admin)

## Kasir

### Catat penjualan

1. Buka **Penjualan → Catat Penjualan**. Periksa **Tanggal & Waktu**.
2. Pilih **Metode Pembayaran: Tunai** atau **QRIS**. Transaksi baru tidak dapat
   disimpan sebelum salah satu dipilih.
3. Pilih menu, klik **Tambah Menu**, lalu isi jumlahnya. Ulangi untuk setiap
   menu dalam pesanan dan tambahkan **Catatan** jika perlu.
4. Periksa kebutuhan bahan, lalu klik **Simpan penjualan**. Penjualan memotong
   stok sesuai resep. Item yang dijual tanpa resep tetap tercatat, tetapi
   tidak memotong stok.
5. Pastikan penjualan muncul di riwayat, termasuk kolom **Bayar**. Di mode
   cloud, periksa juga antrean dan konflik. Nomor yang tampil sebelum
   sinkronisasi bisa berbeda dari nomor final yang ditetapkan server.

Jika stok ditolak, periksa bahan yang disebut di pesan. Jangan membuat
penjualan duplikat jika transaksi aslinya masih tertunda atau berstatus
konflik. Jika penjualan yang sudah tercatat perlu dikoreksi, minta admin
mengubahnya dari riwayat **Penjualan**. Admin juga dapat melengkapi metode
bayar transaksi lama yang masih tampil sebagai **—**.

### Catat stok masuk atau keluar

1. Buka **Mutasi Stok**. Pilih **Stok Masuk** untuk bahan yang diterima atau
   **Stok Keluar** untuk pengeluaran manual, misalnya bahan rusak.
2. Pilih **Bahan**, isi **Jumlah** sesuai satuan bahan, dan isi alasan atau
   keterangan sesuai formulir. Periksa tanggal dan waktu.
3. Klik **Simpan mutasi**. Periksa riwayat dan saldo di **Bahan & Stok**. Di
   mode cloud, cek antrean untuk memastikan transaksi sudah terkirim.

Jangan mencatat ulang bahan yang sudah dipotong otomatis oleh penjualan.
Perbaikan mutasi yang berasal dari penjualan dilakukan admin lewat
**Penjualan**. Admin dapat mengubah mutasi manual dari **Mutasi Stok**.

### Periksa stok dan buat laporan

- Bagian **Perlu Restock** di **Dashboard** menampilkan bahan yang perlu diisi
  ulang. Buka **Bahan & Stok** untuk melihat satuan, saldo, dan status
  **Aman**, **Menipis**, atau **Habis**.
- Di **Laporan**, pilih periode dan periksa rekap bahan, menu terjual, dan
  detail mutasi. Gunakan **Export Ringkasan**, **Export Penjualan**, atau
  **Export Detail** untuk CSV, atau pilih **Cetak**. Laporan mencatat kuantitas
  stok dan penjualan; tidak ada nilai omzet atau laba.

## Sesi dan perangkat

- Aplikasi menutup sesi otomatis setelah **15 menit** tanpa sentuhan, klik,
  ketikan, atau gulir. Sinkronisasi di latar belakang tidak memperpanjang sesi.
  Simpan transaksi sebelum meninggalkan perangkat; isian formulir yang belum
  disimpan hilang saat sesi berakhir.
- Di mode cloud, satu akun hanya aktif di satu perangkat. Login terakhir
  menggantikan sesi sebelumnya, dan perangkat lama keluar setelah menerima
  perubahan. Perangkat yang sedang offline masih dapat mencatat; sesi diperiksa
  sebelum antreannya dikirim. Jika sudah digantikan, masuk lagi dengan akun
  pemilik antrean—transaksi tertunda tetap tersimpan. Sesi yang berakhir saat
  perangkat offline baru bisa dibuka lagi setelah internet tersedia.
- **Mode Lokal** tidak membatasi lintas perangkat karena akun tersimpan terpisah
  di setiap browser.

## Pergantian sif dan transaksi offline

**Mode Lokal** menyimpan data di browser perangkat itu saja, tanpa pengiriman
otomatis ke cloud. Di **mode cloud**, aplikasi bisa dipakai sementara tanpa
koneksi jika sesi/profil sebelumnya masih tersimpan dan aplikasi sudah siap
offline. Login baru ke cloud membutuhkan internet.

1. **Sebelum keluar, mengganti akun, atau memperbarui aplikasi**, sambungkan
   perangkat ke internet dengan akun yang mencatat transaksi. Tunggu sampai
   status **Tertunda** dan **Menyinkronkan** selesai. Klik indikator koneksi
   untuk mencoba sinkronisasi manual jika perlu. Periksa juga **Konflik**.
   Untuk transaksi penting, cocokkan dengan riwayat dari perangkat lain.
2. Jika masih tertunda, gunakan perangkat dan profil browser yang sama.
   Antrean terikat pada akun pembuat; kasir berikutnya tidak mengirimnya atas
   nama sendiri. Jika telanjur berganti akun, gunakan kembali akun pemilik
   untuk mengirim transaksi. Jangan hapus data situs atau instal ulang untuk
   membersihkan antrean.
3. Jika muncul **Konflik**, baca alasan penolakan. Setelah penyebab diselesaikan
   (misalnya penerimaan bahan yang benar sudah dicatat), pemilik entri dapat
   menekan **Coba lagi** saat online. Jika transaksi batal atau sudah ditemukan
   tercatat di server, admin aktif dapat memilih **Buang** setelah verifikasi.
   Tombol ini menghapus salinan antrean, bukan transaksi yang ada di server.
4. Entri lama tanpa pemilik muncul di **Konflik** untuk ditinjau admin. Cocokkan
   dengan riwayat penjualan/mutasi sebelum memutuskan apakah transaksi perlu
   dicatat atau entri dibuang. Entri lama tidak dikirim otomatis.

Pesan **dicatat** menunjukkan perubahan sudah diterima aplikasi pada
perangkat. Di mode cloud, transaksi masih dapat ditolak server, misalnya
ketika perangkat lain lebih dulu memakai stok yang sama.

## Admin

### Konten Website

Buka **Konten Website** sebagai admin saat terhubung ke Supabase. Pilih bagian
halaman untuk mengubah teks, logo, foto, atau sertifikat. Gambar menerima
JPG, PNG, atau WebP hingga 5 MB. Di **Katalog publik**, pilih menu yang tampil,
isi harga rupiah, dan atur foto, favorit, dan urutannya. Periksa daftar sebelum
publikasi pertama, terutama jika menu pernah diganti nama.

Klik **Terbitkan perubahan**, lalu buka website untuk memeriksa hasilnya.
Cache diperbarui mulai sekitar satu menit setelah permintaan terakhir yang
tersimpan. Menu bertanda **Khusus website** tidak tercatat sebagai menu stok.
Nama dan kategori menu yang terhubung mengikuti **Menu & Resep**; arsipnya
juga menyembunyikannya di website. Deskripsi publik, foto, dan urutan kartu
favorit dapat diatur di **Katalog publik**. Identitas, alamat, jam buka,
dan tautan kedai mengikuti **Pengaturan** setelah sinkron ke cloud.

Mode lokal tidak dapat menerbitkan. Backup stok tidak mencakup pengaturan
publikasi atau gambar website.

### Kelola bahan, menu, dan resep

- **Bahan & Stok → Tambah Bahan**: isi nama, kategori, satuan, dan stok
  minimum. Stok awal opsional dicatat sebagai mutasi masuk.
- **Menu & Resep → Tambah Menu**: isi nama dan kategori. Masukkan setiap bahan
  untuk **satu porsi**, menggunakan satuan bahan yang tampil. Tandai resep
  sebagai estimasi bila takarannya belum baku. Setelah simpan, buka kembali
  menu untuk memeriksa takaran dan penanda menu tanpa resep.
- Arsipkan bahan atau menu yang sudah tidak dipakai agar keluar dari daftar
  aktif dengan riwayat tetap tersimpan. Di mode cloud, cek bahwa perubahan
  katalog selesai tersinkron sebelum kasir lain menggunakannya.

### Kelola akun

Buka **Pengguna → Tambah Pengguna** dan gunakan peran **Staf** untuk kasir.
Admin dapat mengubah nama, peran, dan status akun, serta menggunakan **Reset
Password**. Pada mode cloud, pengelolaan akun membutuhkan koneksi internet.
Pertahankan minimal satu admin aktif dan selesaikan antrean staf sebelum
menonaktifkan akunnya. Jika muncul pesan bahwa profil tersimpan tetapi status
masuk gagal diubah, simpan ulang status yang sama.

Admin dapat mengganti password sendiri di **Pengaturan → Keamanan Akun**.
Mode lokal meminta password saat ini.

### Cadangkan dan pulihkan data

1. **Cadangkan:** di mode cloud, selesaikan antrean dan konflik, lalu pastikan
   perangkat admin telah menyegarkan data. Buka **Pengaturan → Data & Backup →
   Unduh backup JSON** dan simpan file dengan akses terbatas. Backup adalah
   salinan data yang tampil di perangkat, tidak mencakup antrean IndexedDB.
   Backup mode lokal dapat berisi salt dan hash password akun.
2. **Pulihkan:** hentikan pencatatan sementara, periksa antrean di setiap
   perangkat, dan simpan backup terbaru sebelum melanjutkan. Pilih **Pulihkan
   backup**, pilih JSON yang sesuai, periksa ringkasan, lalu klik **Pulihkan
   data**. Pemulihan mengganti data yang ada, termasuk katalog dan riwayat.
3. **Periksa:** tunggu pesan berhasil, lalu cocokkan katalog, saldo stok,
   riwayat penjualan, dan pengaturan kedai dengan backup. Untuk mode cloud,
   cek hasilnya juga dari perangkat kedua sebelum kasir kembali mencatat.

| Tindakan | Kapan dipakai | Dampak |
| --- | --- | --- |
| **Migrasikan Data Lokal ke Cloud** | Memindahkan data ke cloud yang belum terisi | Menyalin data operasional; permintaan ditolak jika cloud sudah berisi data. Akun lokal tidak ikut. |
| **Pulihkan backup** | Sengaja mengganti data dengan salinan sebelumnya | Menimpa data bisnis. Akun Supabase tetap; pemulihan lokal juga mengambil akun dari backup dan membutuhkan minimal satu admin aktif dengan kredensial valid. |
| **Reset data operasional** | Sengaja kembali ke data contoh | Mengganti bahan, menu, penjualan, dan mutasi dengan data awal. Akun dan pengaturan kedai tetap. |

Di mode cloud, ketiga tindakan memerlukan koneksi dan antrean kosong di
perangkat yang menjalankan tindakan. Periksa perangkat kasir lain secara
terpisah. Aplikasi membatasi payload cloud sampai **4 MiB**; untuk backup
yang melebihi batas, hubungi admin database.

Jika layar menampilkan **Data gagal dimuat**, jangan hapus data situs.
Hubungi admin/operator agar salinan browser dan antrean diperiksa sebelum
mencoba pemulihan. Lihat [panduan operator](../supabase/PANDUAN.md#13-troubleshooting).

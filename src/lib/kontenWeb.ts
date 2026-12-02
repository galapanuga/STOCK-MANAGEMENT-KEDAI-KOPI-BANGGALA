export const bagianWebsite = {
  'Identitas dan beranda': {
    logo: ['Logo', '/images/logo.png'],
    heroKicker: ['Teks di atas judul', 'KEDAI KOPI BANGGALA · SEJAK 15 JANUARI 2024'],
    heroDescription: ['Deskripsi beranda', 'Banggala percaya pada langkah kecil yang konsisten — makanan yang dimasak dengan jujur, tempat yang dirawat dengan sabar, dan perjalanan mandiri yang dijalani hari demi hari.'],
    heroImage: ['Foto beranda', '/images/kopi-susu-gaoel.jpg'],
    heroImageAlt: ['Teks alternatif foto beranda', 'Kopi susu Gaoel khas Kedai Kopi Banggala'],
    heroProduct: ['Nama produk di foto', 'Kopi Susu Gaoel'],
    heroCaption: ['Keterangan produk', 'Racikan Kedai Kopi Banggala'],
    heroPrice: ['Harga produk di foto', 'Rp17.000'],
    heroDelivery: ['Ajakan pesan antar', 'Pesan untuk dinikmati di rumah'],
    quoteKicker: ['Pengantar kutipan', 'THE JOURNEY OF INDEPENDENCE · NILAI HIDUP KEDAI'],
    quote: ['Kutipan', '“Sesuatu yang sedikit namun berkelanjutan itu jauh lebih baik daripada sesuatu yang banyak tetapi membuatmu bosan dan berhenti.”'],
    quoteAuthor: ['Sumber kutipan', '— Ali bin Abi Thalib'],
  },
  'Favorit dan daftar menu': {
    favoritesKicker: ['Pengantar favorit', '● FAVORIT SEPANJANG WAKTU'],
    favoritesTitle: ['Judul favorit', 'Yang sederhana, justru sering dirindukan.'],
    favoritesBody: ['Deskripsi favorit', 'Racikan santapan rumahan yang menghangatkan perut dan kopi jujur yang setia menemani obrolan tetangga.'],
    favoritesNote: ['Catatan favorit', 'BAHAN PILIHAN · HALAL · GURIH'],
    catalogKicker: ['Pengantar daftar menu', 'DAFTAR SEDUHAN & OLAHAN DAPUR'],
    catalogBody: ['Deskripsi daftar menu', 'Harga jujur bersahabat, dibuat segar sesuai pesanan Anda di Jadimulya, Gunungjati.'],
  },
  'Sertifikat halal': {
    halalKicker: ['Pengantar sertifikat', 'RESMI TERDAFTAR · KEMENAG RI · BPJPH'],
    halalTitle: ['Judul sertifikat', 'Tersertifikasi Halal Indonesia'],
    halalBody: ['Petunjuk verifikasi', 'Pindai kode QR pada sertifikat untuk memverifikasi status halal Kedai Kopi Banggala.'],
    halalImage: ['Gambar sertifikat', '/images/halal-vertical.png'],
  },
  'Cerita kedai': {
    storyKicker: ['Pengantar cerita', 'TENTANG BANGGALA'],
    storyTitle: ['Judul cerita', 'Tiga hal yang kami pegang.'],
    storyBody: ['Deskripsi cerita', 'Bukan sekadar tempat ngopi. Banggala adalah langkah nyata kemandirian yang dimulai pada 15 Januari 2024.'],
    pillar1Title: ['Judul pilar pertama', 'Mandiri'],
    pillar1Body: ['Deskripsi pilar pertama', 'Modal mandiri sejak awal, dengan kualitas pelayanan yang dijaga konsisten di setiap racikan.'],
    pillar1Note: ['Catatan pilar pertama', 'Berpijak di kaki sendiri'],
    pillar2Title: ['Judul pilar kedua', 'Sederhana'],
    pillar2Body: ['Deskripsi pilar kedua', 'Kesederhanaan ruang dan sajian yang membawa manfaat nyata bagi tetangga sekitar.'],
    pillar2Note: ['Catatan pilar kedua', 'Rendah hati & nyata manfaat'],
    pillar3Title: ['Judul pilar ketiga', 'Berkah, Sukses, Kaya'],
    pillar3Body: ['Deskripsi pilar ketiga', 'Niat baik dalam berdagang dan kerja keras untuk membawa kebaikan bersama.'],
    pillar3Note: ['Catatan pilar ketiga', 'Doa & kerja keras sehari-hari'],
  },
  'Lokasi, pesan antar, dan footer': {
    locationKicker: ['Pengantar lokasi', 'MAMPIR & DUDUK BERSAMA'],
    locationTitle: ['Judul lokasi', 'Kedai Kopi Banggala Cirebon'],
    mapEmbed: ['URL sematan Google Maps (opsional)', ''],
    parking: ['Informasi parkir', 'Parkir motor luas & area santai beratap tersedia'],
    deliveryTitle: ['Judul pesan antar', 'Mau ngopi di rumah atau kantor?'],
    deliveryBody: ['Deskripsi pesan antar', 'Pesan langsung lewat aplikasi pesan antar langganan Anda.'],
    footerBody: ['Deskripsi di footer', 'Menyeduh rasa persaudaraan dan kehangatan kopi tetangga di tanah Cirebon.'],
    footerLocation: ['Label lokasi di footer', 'CIREBON, JAWA BARAT'],
  },
}

export const teksAwal = Object.fromEntries(
  Object.values(bagianWebsite).flatMap((bagian) =>
    Object.entries(bagian).map(([key, [, nilai]]) => [key, nilai]),
  ),
)

export const kolomGambar = new Set(['logo', 'heroImage', 'halalImage'])

export interface MenuWeb {
  websiteOnly?: boolean
  name?: string
  category?: string
  description?: string
  price: number | ''
  label: string
  note: string
  image: string
  favorite: boolean
  favoriteOrder?: number
  favoriteDescription: string
  visible: boolean
  order: number
}

const katalogAwal: Record<string, number> = {
  mnu_teh: 5000, mnu_airmineral: 5000, mnu_kopiracik: 8000, mnu_kopisusugaoel: 17000,
  mnu_kopisusukedai: 17000, mnu_soklat: 17000, mnu_matchacih: 17000, mnu_americano: 17000,
  mnu_indomie: 8500, mnu_telurbarendo: 16000, mnu_mienyemek: 16000, mnu_ayampenyet: 20000,
  mnu_bisakenyang: 32000, mnu_kentang: 12000, mnu_sempol: 12000, mnu_otakotak: 12000,
  mnu_kebab: 12000, mnu_canesusu: 10000, mnu_rotimaryam: 9000, mnu_nutrisari: 7000,
  mnu_goodday: 7000, mnu_indocafe: 7000, mnu_maxtea: 8000, mnu_dancow: 10000,
  mnu_add_nasi: 5000, mnu_add_telur: 5000, mnu_add_sosis: 6000, mnu_add_nugget: 6000,
}

const fotoFavorit: Record<string, string> = {
  mnu_mienyemek: '/images/mie-nyemek.jpg',
  mnu_telurbarendo: '/images/nasi-telur-barendo.jpg',
  mnu_ayampenyet: '/images/nasi-ayam-penyet.jpg',
}

const deskripsiFavorit: Record<string, string> = {
  mnu_mienyemek: 'Kuah kental gurih, pas disantap senja hingga malam.',
  mnu_telurbarendo: 'Nasi dengan telur barendo.',
  mnu_ayampenyet: 'Nasi ayam penyet.',
}

export function menuWebAwal(id: string, kategori: string, publikasiPertama: boolean): MenuWeb {
  const price = Object.hasOwn(katalogAwal, id) ? katalogAwal[id] : ''
  const image = Object.hasOwn(fotoFavorit, id) ? fotoFavorit[id] : ''
  const urutan = Object.keys(katalogAwal).indexOf(id)
  const label = urutan < 0 ? kategori : urutan < 8 ? 'Minuman' : urutan < 12 ? 'Biar Galaper' :
    urutan < 19 ? 'Biar Gabosen' : urutan < 24 ? 'Minuman Sachet' : 'Additional'
  const catatan: Record<string, string> = {
    Minuman: urutan >= 3 ? 'Extra shot +Rp10.000' : 'Minuman',
    'Biar Galaper': 'Olahan kedai',
    'Biar Gabosen': id === 'mnu_bisakenyang' ? 'Biar gabosen' : 'Camilan',
    'Minuman Sachet': 'Es kosong +Rp1.000',
    Additional: 'Tambahan',
  }
  return {
    price,
    label,
    note: urutan >= 0 ? catatan[label] : '',
    image,
    favorite: publikasiPertama && Boolean(image),
    favoriteDescription: Object.hasOwn(deskripsiFavorit, id) ? deskripsiFavorit[id] : '',
    visible: publikasiPertama && price !== '',
    order: urutan + 1 || 99,
  }
}

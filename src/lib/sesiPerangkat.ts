const KUNCI_SESI = 'banggala_sesi_perangkat'
export const KUNCI_AKTIVITAS = 'banggala_aktivitas_terakhir'
const JEDA_TULIS_AKTIVITAS_MS = 5_000

/** Batas diam sebelum sesi ditutup otomatis. */
export const BATAS_DIAM_MS = 15 * 60 * 1000

let terakhirTulis = 0

export function ambilSesiPerangkat(): string | null {
  try {
    const nilai = localStorage.getItem(KUNCI_SESI)
    return nilai && nilai.length >= 16 ? nilai : null
  } catch {
    return null
  }
}

/**
 * Klaim `session_id` pada access token Supabase. Server memakai klaim yang sama
 * untuk memutuskan sesi mana yang boleh menulis.
 */
export function sesiDariToken(accessToken: string | null | undefined): string | null {
  if (!accessToken) return null
  try {
    const bagian = accessToken.split('.')[1]
    if (!bagian) return null
    const isi = JSON.parse(atob(bagian.replace(/-/g, '+').replace(/_/g, '/'))) as {
      session_id?: unknown
    }
    return typeof isi.session_id === 'string' && isi.session_id.length >= 16
      ? isi.session_id
      : null
  } catch {
    return null
  }
}

export function simpanSesiPerangkat(sesi: string): void {
  try {
    localStorage.setItem(KUNCI_SESI, sesi)
  } catch {
    // Penyimpanan opsional: tanpa ini sesi perangkat tidak dapat diperiksa.
  }
}

export function hapusSesiPerangkat(): void {
  try {
    localStorage.removeItem(KUNCI_SESI)
  } catch {
    // abaikan
  }
}

export function sesiCocok(
  sesiServer: string | null | undefined,
  sesiLokal = ambilSesiPerangkat(),
): boolean {
  return Boolean(sesiServer) && sesiServer === sesiLokal
}

export function catatAktivitas(sekarang = Date.now()): void {
  if (sekarang - terakhirTulis < JEDA_TULIS_AKTIVITAS_MS) return
  // Aktivitas setelah batas diam tidak memperpanjang sesi: pengguna harus login ulang.
  if (menungguTerlaluLama(sekarang)) return
  terakhirTulis = sekarang
  try {
    localStorage.setItem(KUNCI_AKTIVITAS, String(sekarang))
  } catch {
    // abaikan
  }
}

export function terakhirAktivitas(): number | null {
  try {
    const mentah = localStorage.getItem(KUNCI_AKTIVITAS)
    if (!mentah) return null
    const waktu = Number(mentah)
    return Number.isFinite(waktu) ? waktu : null
  } catch {
    return null
  }
}

export function menungguTerlaluLama(sekarang = Date.now()): boolean {
  const terakhir = terakhirAktivitas()
  return terakhir !== null && sekarang - terakhir >= BATAS_DIAM_MS
}

export function hapusAktivitas(): void {
  terakhirTulis = 0
  try {
    localStorage.removeItem(KUNCI_AKTIVITAS)
  } catch {
    // abaikan
  }
}

/**
 * Tandai sesi berakhir tanpa menghapus kuncinya, agar tab lain di perangkat ini
 * ikut keluar pada pemeriksaan berikutnya.
 */
export function tandaiSesiBerakhir(sekarang = Date.now()): void {
  terakhirTulis = 0
  try {
    localStorage.setItem(KUNCI_AKTIVITAS, String(sekarang - BATAS_DIAM_MS))
  } catch {
    // abaikan
  }
}

const KUNCI_SESI = 'banggala_sesi_perangkat'
const KUNCI_AKTIVITAS = 'banggala_aktivitas_terakhir'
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

export function buatSesiPerangkat(): string {
  const acak = crypto.getRandomValues(new Uint8Array(16))
  return [...acak].map((b) => b.toString(16).padStart(2, '0')).join('')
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

/** Server tanpa penanda sesi (instalasi lama) tidak mengunci perangkat. */
export function sesiCocok(
  sesiServer: string | null | undefined,
  sesiLokal = ambilSesiPerangkat(),
): boolean {
  if (!sesiServer) return true
  return Boolean(sesiLokal) && sesiServer === sesiLokal
}

export function catatAktivitas(sekarang = Date.now()): void {
  if (sekarang - terakhirTulis < JEDA_TULIS_AKTIVITAS_MS) return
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

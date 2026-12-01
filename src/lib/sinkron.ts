import type { DB } from '../types'
import { muatDBSupabase } from './cloudDb'
import { adaAntreanTertunda, ambilSemuaAntrean, prosesAntreanOutbox } from './outboxQueue'
import { klienDenganToken, supabase, tokenUntukAkun } from './supabase'

/**
 * Urutan startup yang benar:
 *   1. Cache lokal sudah ditampilkan lebih dulu (instan).
 *   2. Kirim antrean outbox yang tertunda.
 *   3. Baru tarik snapshot cloud, agar perubahan offline tidak tertimpa.
 */
export async function sinkronkanAwal(
  muat: (ambil: () => Promise<DB | null>) => Promise<void>,
): Promise<void> {
  const klien = supabase
  if (!klien) return
  if (typeof navigator !== 'undefined' && !navigator.onLine) return

  const { data, error } = await klien.auth.getSession()
  if (error || !data.session) return
  const pemilikId = data.session.user.id
  await prosesAntreanOutbox()
  // Jangan timpa data optimistis di perangkat dengan snapshot cloud selama
  // akun ini masih memiliki perubahan yang belum terkirim.
  if (adaAntreanTertunda(await ambilSemuaAntrean(), pemilikId)) return

  await muat(async () => {
    const sesi = await klien.auth.getSession()
    const token = tokenUntukAkun(sesi.error ? null : sesi.data.session, pemilikId)
    if (!token) return null
    const snapshot = await muatDBSupabase(klienDenganToken(token))
    const terbaru = await klien.auth.getSession()
    return !terbaru.error && tokenUntukAkun(terbaru.data.session, pemilikId) ? snapshot : null
  })
}

export async function terapkanSnapshot(
  ambil: () => Promise<DB | null>,
  berlaku: () => boolean,
  revisi: () => number,
  terapkan: (db: DB) => void,
): Promise<boolean> {
  const sebelum = revisi()
  const data = await ambil()
  if (!data || !berlaku()) return true
  if (sebelum !== revisi()) return false
  terapkan(data)
  return true
}

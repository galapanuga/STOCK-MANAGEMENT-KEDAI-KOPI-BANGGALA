import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from 'react'
import type { DB, User } from '../types'
import {
  buatPassword,
  hapusSesi,
  ambilSesi,
  simpanSesi,
  verifikasiPassword,
} from '../lib/auth'
import {
  mapBahanFromRow,
  mapLogFromRow,
  mapMenuFromRow,
  mapMutasiFromRow,
  mapPengaturanFromRow,
  mapPenjualanFromRow,
  mapProfilFromRow,
  type BahanRow,
  type LogAktivitasRow,
  type MenuRow,
  type MutasiRow,
  type PengaturanRow,
  type PenjualanRow,
  type ProfilRow,
} from '../lib/cloudDb'
import { ambilProfilCloud, catatGantiPasswordCloud, daftarkanSesiCloud } from '../lib/rpc'
import { langgananPeristiwaSinkron } from '../lib/peristiwa'
import { sinkronkanAwal, terapkanSnapshot } from '../lib/sinkron'
import { inisialisasiDB } from '../lib/seed'
import { simpanDB } from '../lib/storage'
import {
  BATAS_DIAM_MS,
  KUNCI_AKTIVITAS,
  catatAktivitas,
  hapusAktivitas,
  hapusSesiPerangkat,
  menungguTerlaluLama,
  sesiCocok,
  sesiDariToken,
  simpanSesiPerangkat,
  tandaiSesiBerakhir,
  terakhirAktivitas,
} from '../lib/sesiPerangkat'
import {
  apakahSupabaseAktif,
  emailDariUsername,
  klienDenganToken,
  supabase,
} from '../lib/supabase'

interface AuthContextValue {
  db: DB | null
  setDb: Dispatch<SetStateAction<DB | null>>
  user: User | null
  siap: boolean
  modeOnline: boolean
  galatCache: string | null
  pesanKeluar: string | null
  sinkronUlang: () => Promise<void>
  login: (username: string, password: string) => Promise<void>
  logout: () => void
  gantiPassword: (userId: string, passwordBaru: string) => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)
const KUNCI_PROFIL_CACHE = 'banggala_profil_cache'

function bacaIdLama(record: unknown): string | null {
  if (record && typeof record === 'object' && 'id' in record && typeof record.id === 'string') {
    return record.id
  }
  return null
}

function bacaCacheProfil(): User | null {
  try {
    const mentah = localStorage.getItem(KUNCI_PROFIL_CACHE)
    if (!mentah) return null
    const data = JSON.parse(mentah) as User
    if (!data?.id || !data?.username) return null
    return data
  } catch {
    return null
  }
}

function simpanCacheProfil(profil: User | null): void {
  try {
    if (!profil) {
      localStorage.removeItem(KUNCI_PROFIL_CACHE)
      return
    }
    localStorage.setItem(KUNCI_PROFIL_CACHE, JSON.stringify(profil))
  } catch {
    // cache bersifat opsional
  }
}

function gabungProfilKeDb(db: DB, profil: User): DB {
  const ada = db.users.some((u) => u.id === profil.id)
  return {
    ...db,
    users: ada
      ? db.users.map((u) => (u.id === profil.id ? profil : u))
      : [...db.users, profil],
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [db, ubahDb] = useState<DB | null>(null)
  const revisiDb = useRef(0)
  // Hanya tab yang benar-benar mengubah data yang boleh menulis cache saat ditutup.
  const kotor = useRef(false)
  const setDb: AuthContextValue['setDb'] = useCallback((perubahan) => {
    revisiDb.current++
    kotor.current = true
    ubahDb(perubahan)
  }, [])
  const [siap, setSiap] = useState(false)
  const [userId, setUserId] = useState<string | null>(
    () => (apakahSupabaseAktif ? null : (ambilSesi()?.userId ?? null)),
  )
  const [profil, setProfil] = useState<User | null>(() =>
    apakahSupabaseAktif ? bacaCacheProfil() : null,
  )
  const [galatInit, setGalatInit] = useState<string | null>(null)
  const [galatCache, setGalatCache] = useState<string | null>(null)
  const [pesanKeluar, setPesanKeluar] = useState<string | null>(null)
  const dbAwalSiap = useRef(false)
  const sinkronBerjalan = useRef<Promise<void> | null>(null)
  // Mencegah proses startup memulihkan profil setelah logout otomatis.
  const sesiDiakhiri = useRef(false)
  const sinkronUlang = useCallback(() => {
    if (!dbAwalSiap.current) return Promise.resolve()
    if (sinkronBerjalan.current) return sinkronBerjalan.current
    const proses = (async () => {
      let selesai = false
      while (!selesai) {
        selesai = true
        await sinkronkanAwal(async (ambil) => {
          selesai = await terapkanSnapshot(
            ambil,
            () => sinkronBerjalan.current === proses,
            () => revisiDb.current,
            setDb,
          )
        })
      }
    })().finally(() => {
        if (sinkronBerjalan.current === proses) sinkronBerjalan.current = null
      })
    sinkronBerjalan.current = proses
    return proses
  }, [setDb])

  const keluar = useCallback(
    (pesan: string | null = null) => {
      if (sesiDiakhiri.current) return
      sesiDiakhiri.current = true
      tandaiSesiBerakhir()
      hapusSesiPerangkat()
      setPesanKeluar(pesan)
      if (apakahSupabaseAktif) {
        sinkronBerjalan.current = null
        // Logout otomatis harus tetap berhasil saat offline: cukup hapus sesi
        // lokal, tanpa menunggu permintaan ke server.
        supabase
          ?.auth.signOut({ scope: 'local' })
          .catch(console.error)
        setProfil(null)
        simpanCacheProfil(null)
        return
      }
      hapusSesi()
      setUserId(null)
    },
    [],
  )

  const logout = useCallback(() => keluar(), [keluar])

  // ----------------------------------------------------------------------------
  // 1. Startup: cache lokal dulu, lalu sesi & snapshot cloud
  // ----------------------------------------------------------------------------
  useEffect(() => {
    let aktif = true
    let lepasKunci: (() => void) | undefined

    async function inisialisasi() {
      try {
        const dataLokal = await inisialisasiDB()
        if (!aktif) return
        ubahDb(dataLokal)
        dbAwalSiap.current = true

        if (!apakahSupabaseAktif) {
          if (menungguTerlaluLama()) keluar()
          else setUserId(ambilSesi()?.userId ?? null)
          setSiap(true)
          return
        }

        // --- Mode online ---
        if (menungguTerlaluLama()) {
          keluar()
          setSiap(true)
          return
        }
        const cache = bacaCacheProfil()
        // Sesi yang sudah terlalu lama diam tidak dipulihkan dari cache agar
        // proses startup tidak menimpa logout otomatis.
        const cacheBerlaku = cache && !menungguTerlaluLama() ? cache : null
        const pulihkanCache = () => {
          if (cacheBerlaku && !sesiDiakhiri.current) setProfil(cacheBerlaku)
        }
        pulihkanCache()

        const { data: sesi, error: errorSesi } = await supabase!.auth.getSession()
        if (!aktif) return

        const sedangOnline =
          typeof navigator === 'undefined' || navigator.onLine
        const galatJaringanSesi =
          Boolean(errorSesi) &&
          /fetch|network|load failed|timeout|abort/i.test(errorSesi!.message)

        if (!sesi.session && (!sedangOnline || galatJaringanSesi)) {
          // Offline (atau jaringan gagal): access token bisa saja kedaluwarsa,
          // tetapi profil cache tetap dipakai agar kasir masih bisa mencatat.
          pulihkanCache()
        } else if (!sesi.session) {
          setProfil(null)
          simpanCacheProfil(null)
        } else if (sedangOnline) {
          try {
            const profilCloud = await ambilProfilCloud(
              sesi.session.user.id, klienDenganToken(sesi.session.access_token),
            )
            if (!aktif) return
            if (!sesiDiakhiri.current) {
              if (profilCloud?.aktif &&
                  !sesiCocok(profilCloud.sesiAktif, sesiDariToken(sesi.session.access_token))) {
                // Sesi akun ini sudah dipakai perangkat lain. Logout lokal saja:
                // logout global akan ikut mencabut sesi perangkat yang baru.
                keluar('Sesi di perangkat ini sudah tidak berlaku. Silakan masuk lagi.')
              } else if (profilCloud && profilCloud.aktif) {
                simpanSesiPerangkat(profilCloud.sesiAktif!)
                setProfil(profilCloud)
                simpanCacheProfil(profilCloud)
                setDb((prev) => (prev ? gabungProfilKeDb(prev, profilCloud) : prev))
              } else {
                // Profil tidak ada (dihapus) atau sudah nonaktif: sesi tidak sah.
                keluar('Akun tidak aktif. Hubungi admin.')
              }
            }
          } catch (error) {
            // Offline / server tidak terjangkau: tetap pakai cache.
            console.warn('[Banggala Stock] Profil cloud tidak dapat dimuat:', error)
            pulihkanCache()
          }
        }

        setSiap(true)

        // Sinkronisasi background: outbox dulu, baru snapshot cloud.
        if (
          sesi.session &&
          !sesiDiakhiri.current &&
          typeof navigator !== 'undefined' &&
          navigator.onLine
        ) {
          sinkronUlang()
            .catch((error) => {
              console.warn('[Banggala Stock] Sinkronisasi awal gagal:', error)
            })
        }
      } catch (error: unknown) {
        if (!aktif) return
        setGalatInit(error instanceof Error ? error.message : 'Gagal memuat data.')
        setSiap(true)
      }
    }

    if (apakahSupabaseAktif) {
      void inisialisasi()
    } else {
      async function mulaiLokal() {
        // StrictMode membatalkan pemasangan pertama sebelum meminta kunci.
        await Promise.resolve()
        if (!aktif) return
        if (!navigator.locks) throw new Error('Mode Lokal memerlukan browser yang mendukung penguncian tab.')
        await navigator.locks.request('banggala-db-lokal', { ifAvailable: true }, async (kunci) => {
          if (!aktif) return
          if (!kunci) throw new Error('Mode Lokal sudah terbuka di tab lain. Tutup tab tersebut, lalu muat ulang.')
          const tunggu = new Promise<void>((resolve) => { lepasKunci = resolve })
          await inisialisasi()
          await tunggu
        })
      }
      mulaiLokal().catch((error: Error) => {
        if (!aktif) return
        setGalatInit(error.message)
        setSiap(true)
      })
    }

    return () => {
      aktif = false
      lepasKunci?.()
      dbAwalSiap.current = false
      sinkronBerjalan.current = null
    }
  }, [keluar, setDb, sinkronUlang])

  // ----------------------------------------------------------------------------
  // 2. Persist snapshot ke localStorage (cache offline)
  // ----------------------------------------------------------------------------
  const dbTerakhir = useRef<DB | null>(null)
  dbTerakhir.current = db
  const simpanCache = useCallback((data: DB) => {
    try {
      simpanDB(data)
      if (dbTerakhir.current === data) kotor.current = false
      setGalatCache(null)
    } catch (error) {
      setGalatCache(error instanceof Error ? error.message : 'Cache offline gagal disimpan.')
    }
  }, [])

  // Tulis cache sesekali, bukan tiap perubahan: JSON.stringify seluruh DB mahal
  // dan memblokir UI. shortcut: localStorage ~5 MB; pindah ke IndexedDB bila
  // riwayat melewati ±20k mutasi.
  useEffect(() => {
    if (!db || !kotor.current) return undefined
    const id = setTimeout(() => simpanCache(db), 1000)
    return () => clearTimeout(id)
  }, [db, simpanCache])

  // Simpan perubahan terakhir sebelum tab ditutup dan kunci lokal dilepas.
  useEffect(() => {
    const simpan = () => {
      if (kotor.current && dbTerakhir.current) simpanCache(dbTerakhir.current)
    }
    window.addEventListener('pagehide', simpan)
    return () => window.removeEventListener('pagehide', simpan)
  }, [simpanCache])

  // ----------------------------------------------------------------------------
  // 3. Realtime Supabase
  // ----------------------------------------------------------------------------
  useEffect(() => {
    if (!apakahSupabaseAktif || !supabase || !profil?.id) return

    const perbaruiKoleksi = <T extends { id: string }>(
      daftar: T[],
      item: T,
      urutanAwal = false,
    ): T[] => {
      if (daftar.some((x) => x.id === item.id)) {
        return daftar.map((x) => (x.id === item.id ? item : x))
      }
      return urutanAwal ? [item, ...daftar] : [...daftar, item]
    }

    const channel = supabase
      .channel('banggala_realtime_changes')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'mutasi' },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            const item = mapMutasiFromRow(payload.new as MutasiRow)
            setDb((prev) =>
              prev
                ? {
                    ...prev,
                    mutasi: perbaruiKoleksi(prev.mutasi, item, true),
                  }
                : prev,
            )
          } else if (payload.eventType === 'UPDATE') {
            const item = mapMutasiFromRow(payload.new as MutasiRow)
            setDb((prev) =>
              prev
                ? { ...prev, mutasi: perbaruiKoleksi(prev.mutasi, item) }
                : prev,
            )
          } else if (payload.eventType === 'DELETE') {
            const id = bacaIdLama(payload.old)
            if (!id) return
            setDb((prev) =>
              prev ? { ...prev, mutasi: prev.mutasi.filter((m) => m.id !== id) } : prev,
            )
          }
        },
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'penjualan' },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            const item = mapPenjualanFromRow(payload.new as PenjualanRow)
            setDb((prev) =>
              prev
                ? {
                    ...prev,
                    penjualan: perbaruiKoleksi(prev.penjualan, item, true),
                  }
                : prev,
            )
          } else if (payload.eventType === 'UPDATE') {
            const item = mapPenjualanFromRow(payload.new as PenjualanRow)
            setDb((prev) =>
              prev
                ? { ...prev, penjualan: perbaruiKoleksi(prev.penjualan, item) }
                : prev,
            )
          } else if (payload.eventType === 'DELETE') {
            const id = bacaIdLama(payload.old)
            if (!id) return
            setDb((prev) =>
              prev
                ? { ...prev, penjualan: prev.penjualan.filter((p) => p.id !== id) }
                : prev,
            )
          }
        },
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'bahan' },
        (payload) => {
          if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
            const item = mapBahanFromRow(payload.new as BahanRow)
            setDb((prev) => (prev ? { ...prev, bahan: perbaruiKoleksi(prev.bahan, item) } : prev))
          } else if (payload.eventType === 'DELETE') {
            const id = bacaIdLama(payload.old)
            if (!id) return
            setDb((prev) =>
              prev ? { ...prev, bahan: prev.bahan.filter((b) => b.id !== id) } : prev,
            )
          }
        },
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'menu' },
        (payload) => {
          if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
            const item = mapMenuFromRow(payload.new as MenuRow)
            setDb((prev) => (prev ? { ...prev, menu: perbaruiKoleksi(prev.menu, item) } : prev))
          } else if (payload.eventType === 'DELETE') {
            const id = bacaIdLama(payload.old)
            if (!id) return
            setDb((prev) =>
              prev ? { ...prev, menu: prev.menu.filter((m) => m.id !== id) } : prev,
            )
          }
        },
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'pengaturan' },
        (payload) => {
          if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
            const item = mapPengaturanFromRow(payload.new as PengaturanRow)
            setDb((prev) => (prev ? { ...prev, pengaturan: item } : prev))
          }
        },
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'profiles' },
        (payload) => {
          if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
            const item = mapProfilFromRow(payload.new as ProfilRow)
            setDb((prev) => (prev ? gabungProfilKeDb(prev, item) : prev))
            if (item.id === profil.id) {
              if (!sesiCocok(item.sesiAktif)) {
                keluar('Akun ini baru saja masuk di perangkat lain. Sesi di perangkat ini diakhiri.')
                return
              }
              setProfil(item)
              simpanCacheProfil(item)
              if (!item.aktif) {
                 keluar('Akun tidak aktif. Hubungi admin.')
              }
            }
          } else if (payload.eventType === 'DELETE') {
            const id = bacaIdLama(payload.old)
            if (!id) return
            setDb((prev) =>
              prev ? { ...prev, users: prev.users.filter((u) => u.id !== id) } : prev,
            )
          }
        },
      )
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'log_aktivitas' },
        (payload) => {
          const item = mapLogFromRow(payload.new as LogAktivitasRow)
          setDb((prev) => {
            if (!prev) return prev
            if (prev.log.some((l) => l.id === item.id)) return prev
            return { ...prev, log: [item, ...prev.log].slice(0, 250) }
          })
        },
      )
      .subscribe()

    return () => {
      supabase?.removeChannel(channel)
    }
  }, [keluar, profil?.id, profil?.aktif])

  // ----------------------------------------------------------------------------
  // 4. Sesi Auth berubah (login/logout/refresh)
  // ----------------------------------------------------------------------------
  useEffect(() => {
    if (!apakahSupabaseAktif || !supabase) return

    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') {
        sinkronBerjalan.current = null
        setProfil(null)
        simpanCacheProfil(null)
        return
      }
    })

    return () => data.subscription.unsubscribe()
  }, [])

  // ----------------------------------------------------------------------------
  // 5. Sinkron ulang saat koneksi pulih atau tab kembali terlihat
  // ----------------------------------------------------------------------------
  // Realtime sudah menangani perubahan saat online; tarik penuh hanya saat
  // perangkat baru kembali online / tab dibuka lagi, bukan tiap 20 detik.
  useEffect(() => {
    if (!apakahSupabaseAktif || !profil?.id) return undefined
    const muatUlang = () => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) return
      sinkronUlang().catch((error) => console.warn('[Banggala Stock] Sinkron ulang gagal:', error))
    }
    const saatTerlihat = () => {
      if (document.visibilityState === 'visible') muatUlang()
    }
    window.addEventListener('online', muatUlang)
    document.addEventListener('visibilitychange', saatTerlihat)
    return () => {
      window.removeEventListener('online', muatUlang)
      document.removeEventListener('visibilitychange', saatTerlihat)
    }
  }, [profil?.id, sinkronUlang])

  useEffect(() => {
    if (!profil?.id) return undefined
    return langgananPeristiwaSinkron((peristiwa) => {
      if (peristiwa.tipe === 'sesi-dicabut') {
        keluar('Akun ini dipakai di perangkat lain. Sesi di perangkat ini diakhiri.')
        return
      }
      if (peristiwa.tipe !== 'perlu-sinkron-ulang') return
      if (!apakahSupabaseAktif) return
      if (typeof navigator !== 'undefined' && !navigator.onLine) return
      sinkronUlang()
        .catch((error) => {
          console.warn('[Banggala Stock] Sinkron ulang gagal:', error)
        })
    })
  }, [keluar, profil?.id, sinkronUlang])

  // ----------------------------------------------------------------------------
  // 6. Identitas pengguna
  // ----------------------------------------------------------------------------
  const user = useMemo(() => {
    if (apakahSupabaseAktif) return profil
    if (!db || !userId) return null
    return db.users.find((u) => u.id === userId && u.aktif) ?? null
  }, [db, userId, profil])

  // ----------------------------------------------------------------------------
  // 7. Logout otomatis setelah 15 menit tanpa aktivitas
  // ----------------------------------------------------------------------------
  useEffect(() => {
    if (!user) return undefined
    if (terakhirAktivitas() === null) catatAktivitas()

    const periksa = () => {
      if (!menungguTerlaluLama()) return false
      keluar(`Sesi berakhir karena tidak ada aktivitas selama ${BATAS_DIAM_MS / 60_000} menit. Silakan masuk lagi.`)
      return true
    }
    periksa()

    const aktivitas = (event: Event) => {
      if (periksa()) {
        event.stopPropagation()
        return
      }
      catatAktivitas()
    }
    const saatTerlihat = () => {
      if (document.visibilityState === 'visible') periksa()
    }
    // Tab lain di perangkat ini menandai sesi berakhir lewat localStorage.
    const saatTabLain = (event: StorageEvent) => {
      if (event.key === KUNCI_AKTIVITAS) periksa()
    }
    const timer = window.setInterval(periksa, 15_000)
    window.addEventListener('pointerdown', aktivitas, { passive: true, capture: true })
    window.addEventListener('click', aktivitas, true)
    window.addEventListener('keydown', aktivitas, true)
    window.addEventListener('wheel', aktivitas, { passive: true })
    window.addEventListener('touchmove', aktivitas, { passive: true })
    window.addEventListener('storage', saatTabLain)
    document.addEventListener('visibilitychange', saatTerlihat)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('pointerdown', aktivitas, true)
      window.removeEventListener('click', aktivitas, true)
      window.removeEventListener('keydown', aktivitas, true)
      window.removeEventListener('wheel', aktivitas)
      window.removeEventListener('touchmove', aktivitas)
      window.removeEventListener('storage', saatTabLain)
      document.removeEventListener('visibilitychange', saatTerlihat)
    }
  }, [keluar, user])

  // ----------------------------------------------------------------------------
  // 8. Aksi autentikasi
  // ----------------------------------------------------------------------------
  const login = useCallback(
    async (username: string, password: string) => {
      const bersih = username.trim().toLowerCase()
      if (!bersih || !password) {
        throw new Error('Username dan password wajib diisi.')
      }

      if (apakahSupabaseAktif) {
        if (typeof navigator !== 'undefined' && !navigator.onLine) {
          throw new Error(
            'Login membutuhkan koneksi internet. Gunakan perangkat yang sudah pernah login untuk membuka aplikasi secara offline.',
          )
        }

        const { data, error } = await supabase!.auth.signInWithPassword({
          email: emailDariUsername(bersih),
          password,
        })

        if (error) {
          if (/fetch|network|load failed/i.test(error.message)) {
            throw new Error('Gagal terhubung ke server. Periksa koneksi internet.')
          }
          throw new Error('Username atau password salah.')
        }
        if (!data.user) throw new Error('Login gagal. Coba lagi.')

        let profilAktif: User
        try {
          const sesiPerangkat = sesiDariToken(data.session?.access_token)
          if (!sesiPerangkat || !data.session) throw new Error('Sesi perangkat tidak valid. Silakan masuk lagi.')
          const klien = klienDenganToken(data.session.access_token)
          const profilCloud = await ambilProfilCloud(data.user.id, klien)
          if (!profilCloud?.aktif) throw new Error('Akun belum memiliki profil aktif. Hubungi admin.')
          await daftarkanSesiCloud(klien)
          simpanSesiPerangkat(sesiPerangkat)
          profilAktif = { ...profilCloud, sesiAktif: sesiPerangkat }
        } catch (error) {
          await supabase!.auth.signOut({ scope: 'local' })
          throw error
        }

        sesiDiakhiri.current = false
        hapusAktivitas()
        catatAktivitas()
        setPesanKeluar(null)
        setProfil(profilAktif)
        simpanCacheProfil(profilAktif)
        setDb((prev) => (prev ? gabungProfilKeDb(prev, profilAktif) : prev))

        sinkronBerjalan.current = null
        sinkronUlang().catch(console.error)
        return
      }

      // --- Mode lokal (fallback tanpa Supabase) ---
      if (!db) throw new Error('Data belum siap. Coba lagi sebentar.')
      const akun = db.users.find((u) => u.username.toLowerCase() === bersih)
      if (!akun || !akun.salt || !akun.passwordHash) {
        throw new Error('Username atau password salah.')
      }
      if (!akun.aktif) throw new Error('Akun ini sedang dinonaktifkan.')

      const cocok = await verifikasiPassword(password, akun.salt, akun.passwordHash)
      if (!cocok) throw new Error('Username atau password salah.')

      simpanSesi(akun.id)
      sesiDiakhiri.current = false
      hapusAktivitas()
      catatAktivitas()
      setPesanKeluar(null)
      setUserId(akun.id)
    },
    [db, setDb, sinkronUlang],
  )

  const gantiPassword = useCallback(
    async (id: string, passwordBaru: string) => {
      if (passwordBaru.length < 6) {
        throw new Error('Password minimal 6 karakter.')
      }

      if (apakahSupabaseAktif) {
        if (!profil || id !== profil.id) {
          throw new Error('Ganti password pengguna lain lewat halaman Pengguna.')
        }
        if (typeof navigator !== 'undefined' && !navigator.onLine) {
          throw new Error('Ganti password membutuhkan koneksi internet.')
        }
        const { error } = await supabase!.auth.updateUser({ password: passwordBaru })
        if (error) throw new Error(error.message || 'Gagal mengganti password.')
        const sekarang = new Date().toISOString()
        catatGantiPasswordCloud().catch((error) =>
          console.warn('[Banggala Stock] Gagal mencatat tanggal ganti password:', error),
        )
        setProfil((prev) => (prev ? { ...prev, passwordChangedAt: sekarang } : prev))
        simpanCacheProfil({ ...profil, passwordChangedAt: sekarang })
        setDb((prev) =>
          prev
            ? {
                ...prev,
                users: prev.users.map((u) =>
                  u.id === id ? { ...u, passwordChangedAt: sekarang } : u,
                ),
              }
            : prev,
        )
        return
      }

      // --- Mode lokal ---
      const { salt, hash } = await buatPassword(passwordBaru)
      const sekarang = new Date().toISOString()

      setDb((prev) => {
        if (!prev) return prev
        const operator = prev.users.find((u) => u.id === userId)
        const target = prev.users.find((u) => u.id === id)
        const logItem = {
          id: `log_${Date.now().toString(36)}`,
          at: sekarang,
          userId: userId ?? 'sistem',
          userName: operator?.nama ?? 'Sistem',
          aksi: 'Ganti password',
          detail: `Password akun "${target?.username ?? id}" diperbarui`,
        }
        return {
          ...prev,
          users: prev.users.map((u) =>
            u.id === id
              ? { ...u, salt, passwordHash: hash, passwordChangedAt: sekarang }
              : u,
          ),
          log: [logItem, ...prev.log].slice(0, 250),
        }
      })
    },
    [profil, userId],
  )

  const nilai = useMemo<AuthContextValue>(
    () => ({
      db,
      setDb,
      user,
      siap,
      modeOnline: apakahSupabaseAktif,
      galatCache,
      pesanKeluar,
      sinkronUlang,
      login,
      logout,
      gantiPassword,
    }),
    [db, user, siap, galatCache, pesanKeluar, sinkronUlang, login, logout, gantiPassword],
  )

  if (!siap) {
    return (
      <div className="grid min-h-screen place-items-center bg-cream px-6">
        <div className="flex flex-col items-center gap-4 text-center">
          <div className="grid size-14 place-items-center rounded-2xl bg-espresso text-2xl text-cream shadow-lg">
            ☕
          </div>
          <div>
            <p className="font-display text-xl font-bold text-espresso">
              Banggala Stock
            </p>
            <p className="mt-1 text-sm text-muted">Menyiapkan data kedai…</p>
          </div>
        </div>
      </div>
    )
  }

  if (galatInit) {
    return (
      <div className="grid min-h-screen place-items-center bg-cream px-6">
        <div className="card max-w-md p-6 text-center">
          <p className="font-display text-lg font-bold text-danger">
            Data gagal dimuat
          </p>
          <p className="mt-2 text-sm text-muted">{galatInit}</p>
          <button
            className="btn btn-primary mt-4"
            onClick={() => window.location.reload()}
          >
            Muat ulang
          </button>
        </div>
      </div>
    )
  }

  return <AuthContext.Provider value={nilai}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth harus dipakai di dalam AuthProvider')
  return ctx
}

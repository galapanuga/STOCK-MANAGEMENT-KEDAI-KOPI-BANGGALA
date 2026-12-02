import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Field, PageHeader } from '../components/ui/Field'
import { useData } from '../context/DataContext'
import { daftarMenuAwal } from '../lib/dataAwal'
import { bagianWebsite, kolomGambar, menuWebAwal, teksAwal, type MenuWeb } from '../lib/kontenWeb'
import { supabase } from '../lib/supabase'

interface Publikasi {
  teks: Record<string, string>
  katalog: Record<string, MenuWeb>
  revisi: string | null
}

const situs = 'https://kedaikopibanggala.vercel.app'
const menuBawaan = new Map(daftarMenuAwal().map((menu) => [menu.nama.toLowerCase(), menu.id]))

function InputGambar({ id, nilai, ubah, sibuk, bolehHapus }: {
  id: string
  nilai: string
  ubah: (url: string) => void
  sibuk: (aktif: boolean) => void
  bolehHapus?: boolean
}) {
  const [galat, setGalat] = useState('')
  const [unggah, setUnggah] = useState(false)

  async function pilih(file: File) {
    if (!supabase) return
    const ekstensi = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }[file.type]
    if (!ekstensi || file.size > 5 * 1024 * 1024) {
      setGalat('Gunakan JPG, PNG, atau WebP dengan ukuran maksimal 5 MB.')
      return
    }
    setGalat('')
    setUnggah(true)
    sibuk(true)
    try {
      const bucket = supabase.storage.from('website')
      const { data, error } = await bucket.upload(`${crypto.randomUUID()}.${ekstensi}`, file)
      if (error) throw error
      ubah(bucket.getPublicUrl(data.path).data.publicUrl)
    } catch {
      setGalat('Gambar gagal diunggah. Periksa koneksi, lalu coba lagi.')
    } finally {
      setUnggah(false)
      sibuk(false)
    }
  }

  return (
    <div className="space-y-2">
      {nilai && (
        <div className="flex flex-wrap items-end gap-2">
          <img className="h-24 max-w-full rounded-lg border border-line object-contain" src={nilai.startsWith('/images/') ? `${situs}${nilai}` : nilai} alt="Pratinjau gambar" />
          {bolehHapus && <button type="button" className="btn btn-outline" onClick={() => ubah('')} disabled={unggah}>Lepas foto</button>}
        </div>
      )}
      <input id={id} className="input max-w-full" type="file" accept="image/jpeg,image/png,image/webp" disabled={unggah} onChange={(e) => {
        const file = e.currentTarget.files?.[0]
        e.currentTarget.value = ''
        if (file) void pilih(file)
      }} />
      {unggah && <p role="status" className="text-sm">Mengunggah gambar…</p>}
      {galat && <p role="alert" className="text-sm">{galat}</p>}
    </div>
  )
}

export function KontenWebPage() {
  const { db } = useData()
  const [draft, setDraft] = useState<Publikasi>()
  const [galat, setGalat] = useState('')
  const [pesan, setPesan] = useState('')
  const [menyimpan, setMenyimpan] = useState(false)
  const [unggahan, setUnggahan] = useState(0)
  const stok = db.menu.filter((item) => !item.arsip)

  useEffect(() => {
    if (!supabase) return
    let aktif = true
    void supabase.from('konten_web').select('teks,katalog,revisi').eq('id', 'utama').maybeSingle().then(({ data, error }) => {
      if (!aktif) return
      if (error) setGalat('Konten gagal dimuat. Periksa koneksi dan pemasangan migrasi, lalu muat ulang halaman.')
      else setDraft(data ? { ...data, teks: { ...teksAwal, ...data.teks } } : { teks: teksAwal, katalog: {}, revisi: null })
    })
    return () => { aktif = false }
  }, [])

  const header = <PageHeader judul="Konten Website" deskripsi="Atur teks, gambar, dan menu yang dilihat pengunjung situs kedai." aksi={
    <a className="btn btn-outline" href={situs} target="_blank" rel="noreferrer">Buka website</a>
  } />

  if (!supabase) return <>{header}<p>Hubungkan Banggala Stock ke Supabase untuk mengedit dan menerbitkan konten.</p></>
  if (!draft) return <>{header}<p role={galat ? 'alert' : 'status'}>{galat || 'Memuat konten website…'}</p></>

  const katalog = {
    ...draft.katalog,
    ...Object.fromEntries(stok.map((item) => [item.id, draft.katalog[item.id] ??
      menuWebAwal(menuBawaan.get(item.nama.toLowerCase()) ?? item.id, item.kategori, !draft.revisi)])),
  }
  const ubahTeks = (key: string, nilai: string) => {
    setPesan('')
    setDraft((lama) => lama && { ...lama, teks: { ...lama.teks, [key]: nilai } })
  }
  const ubahMenu = (id: string, patch: Partial<MenuWeb>) => {
    setPesan('')
    setDraft((lama) => lama && { ...lama, katalog: { ...lama.katalog, [id]: { ...katalog[id], ...lama.katalog[id], ...patch } } })
  }
  const unggah = (aktif: boolean) => setUnggahan((jumlah) => jumlah + (aktif ? 1 : -1))

  async function terbitkan(e: FormEvent) {
    e.preventDefault()
    if (!supabase || !draft || menyimpan || unggahan) return
    setGalat('')
    setPesan('')
    if (!draft.revisi && !stok.length) {
      setGalat('Tambahkan atau sinkronkan menu aktif sebelum menerbitkan konten pertama.')
      return
    }
    if (draft.teks.mapEmbed && !draft.teks.mapEmbed.startsWith('https://www.google.com/maps/embed?')) {
      setGalat('Salin URL dari opsi Sematkan peta di Google Maps.')
      return
    }
    const tidakValid = stok.find(({ id }) => {
      const item = katalog[id]
      return !Number.isSafeInteger(item.order) || item.order < 0 ||
        (item.visible && (item.price === '' || !Number.isSafeInteger(item.price) || item.price < 0))
    })
    if (tidakValid) {
      setGalat(`Periksa harga rupiah dan urutan tampil untuk ${tidakValid.nama}.`)
      return
    }
    setMenyimpan(true)
    try {
      const row = { id: 'utama', teks: draft.teks, katalog, revisi: crypto.randomUUID() }
      const query = draft.revisi
        ? supabase.from('konten_web').update(row).eq('id', 'utama').eq('revisi', draft.revisi)
        : supabase.from('konten_web').insert(row)
      const { data, error } = await query.select('revisi').maybeSingle()
      if (error && error.code !== '23505') throw error
      if (!data) {
        setGalat('Konten telah berubah di perangkat lain. Salin perubahan Anda sebelum memuat ulang halaman.')
        return
      }
      setDraft(row)
      setPesan('Konten diterbitkan. Muat ulang website setelah cache diperbarui.')
    } catch {
      setGalat('Konten gagal diterbitkan. Periksa koneksi dan izin admin, lalu coba lagi.')
    } finally {
      setMenyimpan(false)
    }
  }

  return (
    <>
      {header}
      <p className="mb-5 text-sm text-muted">
        Ubah nama, kategori, dan deskripsi menu di <Link className="underline" to="/menu">Menu &amp; Resep</Link>.
        {' '}Ubah identitas, alamat, jam buka, dan tautan kedai di <Link className="underline" to="/pengaturan">Pengaturan</Link>.
      </p>
      <form onSubmit={terbitkan} noValidate>
        <fieldset disabled={menyimpan} className="min-w-0 space-y-3">
          {Object.entries(bagianWebsite).map(([bagian, kolom]) => (
            <details key={bagian} className="card p-4">
              <summary className="cursor-pointer font-semibold">{bagian}</summary>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                {Object.entries(kolom).map(([key, [label]]) => (
                  <Field key={key} label={label} htmlFor={key}>
                    {kolomGambar.has(key)
                      ? <InputGambar id={key} nilai={draft.teks[key]} ubah={(url) => ubahTeks(key, url)} sibuk={unggah} />
                      : <textarea id={key} className="input min-h-12" rows={2} maxLength={1000} value={draft.teks[key]} onChange={(e) => ubahTeks(key, e.target.value)} />}
                  </Field>
                ))}
              </div>
            </details>
          ))}
          <details className="card p-4">
            <summary className="cursor-pointer font-semibold">Katalog publik · {stok.filter(({ id }) => katalog[id].visible).length} tampil</summary>
            {stok.length === 0 && <p className="mt-4 text-sm">Tambahkan menu aktif di Menu &amp; Resep.</p>}
            {stok.map(({ id, nama }) => {
              const item = katalog[id]
              return (
                <details key={id} className="mt-3 border-t border-line pt-3">
                  <summary className="cursor-pointer">{nama} <span className="text-sm text-muted">· {item.visible ? 'Tampil' : 'Disembunyikan'}</span></summary>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    <label className="flex items-center gap-2"><input type="checkbox" checked={item.visible} onChange={(e) => ubahMenu(id, { visible: e.target.checked })} /> Tampil di website</label>
                    <label className="flex items-center gap-2"><input type="checkbox" checked={item.favorite} onChange={(e) => ubahMenu(id, { favorite: e.target.checked })} /> Pilihan favorit</label>
                    <Field label="Harga (rupiah)" htmlFor={`${id}-harga`}>
                      <input id={`${id}-harga`} className="input" type="number" min={0} step={1} value={item.price} onChange={(e) => ubahMenu(id, { price: e.target.value === '' ? '' : e.target.valueAsNumber })} />
                    </Field>
                    <Field label="Urutan tampil" htmlFor={`${id}-urutan`}>
                      <input id={`${id}-urutan`} className="input" type="number" min={0} value={item.order} onChange={(e) => ubahMenu(id, { order: Number(e.target.value) })} />
                    </Field>
                    <Field label="Label" htmlFor={`${id}-label`}>
                      <input id={`${id}-label`} className="input" maxLength={60} value={item.label} onChange={(e) => ubahMenu(id, { label: e.target.value })} />
                    </Field>
                    <Field label="Catatan" htmlFor={`${id}-catatan`}>
                      <input id={`${id}-catatan`} className="input" maxLength={160} value={item.note} onChange={(e) => ubahMenu(id, { note: e.target.value })} />
                    </Field>
                    {item.favorite && (
                      <Field label="Deskripsi kartu favorit" htmlFor={`${id}-deskripsi`} hint="Jika kosong, kartu memakai deskripsi dari Menu & Resep.">
                        <textarea id={`${id}-deskripsi`} className="input" rows={2} maxLength={200} value={item.favoriteDescription ?? ''} onChange={(e) => ubahMenu(id, { favoriteDescription: e.target.value })} />
                      </Field>
                    )}
                    <Field label="Foto menu" htmlFor={`${id}-foto`}>
                      <InputGambar id={`${id}-foto`} nilai={item.image} ubah={(url) => ubahMenu(id, { image: url })} sibuk={unggah} bolehHapus />
                    </Field>
                  </div>
                </details>
              )
            })}
          </details>
          <div className="space-y-2 py-3">
            <button className="btn btn-primary" type="submit" disabled={unggahan > 0}>{menyimpan ? 'Menerbitkan…' : 'Terbitkan perubahan'}</button>
            {galat && <p role="alert" className="text-sm">{galat}</p>}
            {pesan && <p role="status" className="text-sm">{pesan}</p>}
          </div>
        </fieldset>
      </form>
    </>
  )
}

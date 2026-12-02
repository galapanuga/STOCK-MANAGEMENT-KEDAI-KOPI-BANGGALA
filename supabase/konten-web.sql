begin;

create table if not exists public.konten_web (
  id text primary key check (id = 'utama'),
  teks jsonb not null check (jsonb_typeof(teks) = 'object'),
  katalog jsonb not null check (jsonb_typeof(katalog) = 'object'),
  revisi uuid not null default gen_random_uuid()
);

alter table public.konten_web enable row level security;
revoke all on public.konten_web from public, anon, authenticated;
grant select, insert, update on public.konten_web to authenticated;

drop policy if exists "konten web: admin" on public.konten_web;
create policy "konten web: admin"
  on public.konten_web for all to authenticated
  using (public.banggala_is_admin())
  with check (public.banggala_is_admin());

create or replace function public.konten_website_publik()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'teks', w.teks,
    'menu', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', k.key,
        'name', coalesce(k.value ->> 'name', m.nama),
        'category', coalesce(k.value ->> 'category', m.kategori),
        'description', coalesce(k.value ->> 'description', m.deskripsi),
        'price', k.value -> 'price',
        'label', k.value -> 'label',
        'note', k.value -> 'note',
        'image', k.value -> 'image',
        'favorite', k.value -> 'favorite',
        'favoriteOrder', k.value -> 'favoriteOrder',
        'favoriteDescription', k.value -> 'favoriteDescription',
        'order', k.value -> 'order'
      ) order by (k.value -> 'order'), coalesce(k.value ->> 'name', m.nama), k.key)
      from jsonb_each(w.katalog) k
      left join public.menu m on m.id = k.key
      where k.value -> 'visible' = 'true'::jsonb
        and (not m.arsip or (k.key like 'web:%' and k.value -> 'websiteOnly' = 'true'::jsonb))
    ), '[]'::jsonb),
    'info', (
      select jsonb_build_object(
        'nama', p.nama_kedai, 'tagline', p.tagline, 'alamat', p.alamat, 'kota', p.kota,
        'halal', p.halal_id, 'instagram', p.instagram, 'tiktok', p.tiktok,
        'maps', p.maps_url, 'gofood', p.gofood_url, 'grabfood', p.grabfood_url,
        'jam', p.jam_operasional
      ) from public.pengaturan p where p.id = 'utama'
    )
  ) from public.konten_web w where w.id = 'utama';
$$;

revoke execute on function public.konten_website_publik() from public;
grant execute on function public.konten_website_publik() to anon, authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('website', 'website', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

drop policy if exists "gambar website: unggah admin" on storage.objects;
create policy "gambar website: unggah admin"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'website' and public.banggala_is_admin());

commit;

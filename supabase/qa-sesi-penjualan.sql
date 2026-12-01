-- Jalankan hanya pada database uji kosong setelah schema.sql.
begin;

do $$
begin
  if exists (select 1 from auth.users) or exists (select 1 from pengaturan)
     or exists (select 1 from bahan) or exists (select 1 from menu)
     or exists (select 1 from penjualan) or exists (select 1 from log_aktivitas) then
    raise exception 'Regresi membutuhkan database uji kosong.';
  end if;
end $$;

insert into auth.users (id, email, raw_user_meta_data)
values ('00000000-0000-4000-8000-000000000001', 'qa-sesi@banggala.local', '{}');
update profiles set role = 'admin' where username = 'qa-sesi';
insert into auth.sessions (id, user_id, created_at)
values
  ('00000000-0000-4000-8000-00000000000a', '00000000-0000-4000-8000-000000000001', '2026-01-01'),
  ('00000000-0000-4000-8000-00000000000b', '00000000-0000-4000-8000-000000000001', '2026-01-02');

set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-4000-8000-000000000001","session_id":"00000000-0000-4000-8000-00000000000a"}', true);
select banggala_daftarkan_sesi();
insert into pengaturan (nama_kedai) values ('QA');

select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-4000-8000-000000000001","session_id":"00000000-0000-4000-8000-00000000000b"}', true);
select banggala_daftarkan_sesi();
update pengaturan set nama_kedai = 'QA B' where id = 'utama';

select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-4000-8000-000000000001","session_id":"00000000-0000-4000-8000-00000000000a"}', true);
do $$
begin
  if banggala_is_admin() or exists (select 1 from pengaturan) then
    raise exception 'Sesi A masih memiliki akses setelah B login';
  end if;
  begin
    perform catat_penjualan('qa-tertunda', now(), '[]');
    raise exception 'RPC masih menerima sesi A';
  exception when raise_exception then
    if sqlerrm <> 'SESI_DICABUT' then raise; end if;
  end;
  begin
    perform banggala_daftarkan_sesi();
    raise exception 'Sesi A dapat mengambil alih sesi B lagi';
  exception when raise_exception then
    if sqlerrm <> 'SESI_DICABUT' then raise; end if;
  end;
end $$;

select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-4000-8000-000000000001","session_id":"00000000-0000-4000-8000-00000000000b"}', true);
do $$
begin
  if not banggala_is_admin() or not exists (select 1 from pengaturan where nama_kedai = 'QA B') then
    raise exception 'Sesi B kehilangan akses';
  end if;
end $$;

select ganti_semua_data('{
  "pengaturan":{"id":"utama","nama_kedai":"QA","jam_operasional":{},"kategori_bahan":[],"satuan_bahan":[],"kategori_menu":[]},
  "bahan":[],"menu":[],"mutasi":[],"log":[],
  "penjualan":[
    {"id":"qa-998","nomor":"PJ-20261102-998","tanggal":"2026-11-03T10:00:00+07:00","items":[],"stok_terpotong":false,"user_id":"qa","user_name":"QA","created_at":"2026-11-02T10:00:00+07:00"},
    {"id":"qa-001","nomor":"PJ-20261102-001","tanggal":"2026-11-03T10:00:00+07:00","items":[],"stok_terpotong":false,"user_id":"qa","user_name":"QA","created_at":"2026-11-02T10:00:00+07:00"}
  ]
}');
reset role;

do $$
begin
  if banggala_nomor_penjualan('2026-11-02T10:00:00+07:00') <> 'PJ-20261102-999'
     or banggala_nomor_penjualan('2026-11-02T10:00:00+07:00') <> 'PJ-20261102-1000'
     or banggala_nomor_penjualan('2026-11-03T10:00:00+07:00') <> 'PJ-20261103-001' then
    raise exception 'Counter hasil restore tidak mengikuti nomor yang sudah diterbitkan';
  end if;
end $$;

rollback;

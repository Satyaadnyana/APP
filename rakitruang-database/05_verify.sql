-- =====================================================================
-- RAKIT RUANG — Cek hasil instalasi database
-- File 05 dari 05 · hanya membaca, aman dijalankan berkali-kali
-- Jalankan per blok; bandingkan dengan angka "harusnya" di komentar.
-- =====================================================================

-- A. Jumlah data awal
select 'tabel public'          as cek, count(*)::text as hasil, '25' as harusnya
  from information_schema.tables where table_schema = 'public' and table_type = 'BASE TABLE'
union all select 'kab/kota',            count(*)::text, '14'  from regencies
union all select 'kecamatan',           count(*)::text, '185' from districts
union all select 'kode pos (pasangan)', count(*)::text, '597' from district_postal_codes
union all select 'material',            count(*)::text, '5'   from materials
union all select 'harga material',      count(*)::text, '2 (multiplek umum + wallpanel khusus)' from material_prices
union all select 'jenis item',          count(*)::text, '10'  from item_categories
union all select 'ruangan',             count(*)::text, '4'   from rooms
union all select 'isi paket ruangan',   count(*)::text, '10'  from room_item_categories
union all select 'slot foto halaman',   count(*)::text, '8'   from site_media
union all select 'zona',                count(*)::text, '4'   from zones
union all select 'tarif zona',          count(*)::text, '0 (sengaja kosong)' from zone_rates
union all select 'admin terdaftar',     count(*)::text, '>= 1' from admins
union all select 'bucket storage',      count(*)::text, '3'   from storage.buckets where id in ('catalog','portfolio','service');

-- B. Tabel TANPA Row Level Security → harusnya 0 baris
select c.relname as tabel_tanpa_rls
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity;

-- C. Data pribadi tidak punya policy untuk publik → harusnya 0 baris
select tablename, policyname
from pg_policies
where schemaname = 'public'
  and tablename in ('customers','customer_addresses','consultations','consultation_items',
                    'service_requests','service_request_photos','zones','zone_rates')
  and policyname not like 'admin%'
  and not (policyname = 'app_writer_all' and roles = '{app_writer}'::name[]);  -- policy server (migrasi 07), bukan publik

-- D. Fungsi yang dipakai aplikasi → harusnya 9 baris
select proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and proname in ('is_admin','get_service_quote','set_model_cover','check_model_has_photo',
                  'stale_service_drafts','db_usage','ping','limit_service_photos','get_unit_price')
order by 1;

-- E. Contoh: cek kecamatan + kode pos (Bojonggede 16920) → district_ok & postal_ok = true
select * from get_service_quote('32.01.13', '16920');

-- F. Harga per item untuk multiplek → wallpanel 1.800.000 (khusus), meja tengah 2.700.000 (umum − potongan)
select item_name, price_source, base_price, unit_price from price_matrix where material_slug = 'multiplek' order by item_name;

-- G. Pemakaian kuota (Free Plan: database maks 500 MB)
select * from db_usage();

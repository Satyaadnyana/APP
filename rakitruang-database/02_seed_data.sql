-- =====================================================================
-- RAKIT RUANG — Data awal katalog
-- File 02 dari 05 · jalankan SETELAH 01_schema.sql
-- Isi: zona (tanpa tarif), 5 material + harga multiplek (umum + khusus wallpanel), 10 jenis item,
-- 4 ruangan + isi paketnya, slot foto halaman, pengaturan aplikasi.
-- Wilayah (kab/kota, kecamatan, kode pos) ada di 03_seed_wilayah.sql
-- =====================================================================

-- Contoh zona berdasarkan jarak dari workshop. Ubah nama/jumlahnya sesuai kebutuhan.
insert into zones (name, requires_confirmation, sort_order) values
  ('Zona 1 (dekat)',            false, 1),
  ('Zona 2 (menengah)',         false, 2),
  ('Zona 3 (jauh)',             false, 3),
  ('Zona Khusus (cek admin)',   true,  4);
-- Tarif (zone_rates) SENGAJA KOSONG: dibahas dulu, lalu diisi admin.
-- Kecamatan yang belum masuk zona otomatis "dikonfirmasi admin".

insert into materials (slug, name, description, fit_for, sort_order) values
  ('pvc-board',  'PVC Board',  'Tahan air dan anti rayap. Ringan, tidak lapuk walau lembap.',          'kabinet kamar mandi, kitchen set basah, rak laundry', 1),
  ('multiplek',  'Multiplek',  'Veneer kayu direkatkan bersilang. Kuat menahan beban dan stabil.',      'lemari, rak buku, rangka furnitur',                   2),
  ('blockboard', 'Blockboard', 'Inti kayu solid diapit veneer. Ringan, kokoh untuk panel panjang.',     'lemari pakaian, daun pintu, panel lebar',             3),
  ('blokmild',   'Blokmild',   'Inti blockboard berlapis MDF. Permukaan rata, pas untuk HPL & duco.',   'backdrop TV, kitchen set, lemari HPL',                4),
  ('mdf-mmr',    'MDF / MMR',  'Serat kayu dipadatkan, super rata. MMR (hijau) versi tahan lembap.',    'cat duco, ukiran CNC, area lembap',                   5);

-- Harga: baru multiplek yang pasti (Rp3,3 jt/m; tanpa lapisan dalam −Rp600 rb/m)
insert into material_prices (material_id, price_per_unit, no_lining_discount)
select id, 3300000, 600000 from materials where slug = 'multiplek';

-- Jenis item. per_meter_lari = sisi terpanjang antara panjang & tinggi (min 1 m);
-- per_meter_persegi = 2 sisi terpanjang (masing-masing min 1 m).
insert into item_categories (slug, name, pricing_method, default_length_cm, default_width_cm, default_height_cm, has_inner_lining, sort_order) values
  ('kitchen-set',    'Kitchen Set',             'per_meter_lari',    300, 60, 85,  true,  1),
  ('lemari-pakaian', 'Lemari Pakaian',          'per_meter_lari',    200, 60, 260, true,  2),
  ('lemari-display', 'Lemari Display',          'per_meter_lari',    53,  38, 280, true,  3),
  ('credenza',       'Credenza / Bufet TV',     'per_meter_lari',    310, 40, 34,  true,  4),
  ('wallpanel',      'Wallpanel / Backdrop TV', 'per_meter_persegi', 153, 5,  276, false, 5),
  ('meja-tengah',    'Meja Tengah',             'per_meter_lari',    120, 60, 40,  false, 6),
  ('meja-rias',      'Meja Rias',               'per_meter_lari',    100, 45, 75,  true,  7),
  ('headboard',      'Panel Headboard',         'per_meter_persegi', 200, 5,  120, false, 8),
  ('meja-kerja',     'Meja Kerja',              'per_meter_lari',    120, 60, 75,  false, 9),
  ('rak-buku',       'Rak Buku',                'per_meter_lari',    120, 35, 200, true,  10);

insert into rooms (slug, name, sort_order) values
  ('ruang-keluarga', 'Ruang Keluarga', 1),
  ('kamar-tidur',    'Kamar Tidur',    2),
  ('dapur',          'Dapur',          3),
  ('ruang-kerja',    'Ruang Kerja',    4);

insert into room_item_categories (room_id, item_category_id, sort_order)
select r.id, c.id, x.ord
from (values
  ('ruang-keluarga','wallpanel',1), ('ruang-keluarga','credenza',2), ('ruang-keluarga','lemari-display',3), ('ruang-keluarga','meja-tengah',4),
  ('kamar-tidur','lemari-pakaian',1), ('kamar-tidur','headboard',2), ('kamar-tidur','meja-rias',3),
  ('dapur','kitchen-set',1),
  ('ruang-kerja','meja-kerja',1), ('ruang-kerja','rak-buku',2)
) as x(room, item, ord)
join rooms r on r.slug = x.room
join item_categories c on c.slug = x.item;

-- Harga khusus: Wallpanel / Backdrop TV · Multiplek Rp1.800.000/m² (tanpa potongan)
insert into material_prices (material_id, item_category_id, price_per_unit, no_lining_discount)
select m.id, c.id, 1800000, 0
from materials m, item_categories c
where m.slug = 'multiplek' and c.slug = 'wallpanel';

insert into site_media (slot, label, page, aspect_ratio) values
  ('main_1',            'Foto 1 (kiri)',              'Tampilan Awal', '3:4'),
  ('main_2',            'Foto 2 (tengah)',            'Tampilan Awal', '3:4'),
  ('main_3',            'Foto 3 (kanan)',             'Tampilan Awal', '3:4'),
  ('beranda_hero',      'Hero besar',                 'Beranda',       '3:4'),
  ('beranda_hero_2',    'Hero kecil atas',            'Beranda',       '4:3'),
  ('beranda_hero_3',    'Hero kecil bawah',           'Beranda',       '4:3'),
  ('konsultasi_ruangan','Kartu jalur Per Ruangan',    'Konsultasi',    '16:9'),
  ('konsultasi_item',   'Kartu jalur Per Item',       'Konsultasi',    '16:9');

insert into app_settings (key, value) values
  ('whatsapp_admin',      '"62812xxxxxxx"'),
  ('min_billable_meter',  '1'),
  ('max_service_photos',  '8'),
  ('estimate_disclaimer', '"Estimasi awal, harga final setelah survey & desain."');


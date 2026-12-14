-- =====================================================================
-- RAKIT RUANG / PT CAKRA BAHTERA SEJATI — Skema database (Supabase Free Plan)
-- File 01 dari 05 (sudah termasuk isi migrasi 06) · PostgreSQL 15+ · Jalankan di Supabase Dashboard → SQL Editor
--
-- Modul:
--   A. Wilayah & zona tarif   (dipakai service sekarang, ekspedisi nanti)
--   B. Customer & alamat      (satu sumber data untuk semua layanan)
--   C. Katalog & harga        (konsultasi desain)
--   D. Konsultasi desain      (lead → WhatsApp)
--   E. Service furniture      (form + foto; ongkos dikabarkan admin via WA)
--   F. Portofolio
--   G. Admin, RLS, Storage
--   H. Perawatan (khusus Free Plan: draft basi, ukuran DB, keep-alive)
--
-- Urutan: 01_schema -> 02_seed_data -> 03_seed_wilayah -> 04_setup_admin -> 05_verify
-- =====================================================================

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------
-- ENUM
-- ---------------------------------------------------------------------
create type pricing_method      as enum ('per_meter_lari', 'per_meter_persegi', 'per_unit');
create type consultation_mode   as enum ('per_ruangan', 'per_item', 'custom');  -- custom = desain/kebutuhan di luar katalog, langsung ke admin
create type design_service_type as enum ('design_build', 'custom_furniture');
create type lead_status         as enum ('baru', 'dihubungi', 'survey', 'penawaran', 'deal', 'batal');
create type damage_level        as enum ('ringan', 'sedang', 'berat', 'belum_dinilai');
create type service_status      as enum ('draft', 'baru', 'dinilai', 'dijadwalkan', 'dikerjakan', 'selesai', 'batal');
create type rate_type           as enum ('service_visit', 'service_minimum', 'survey');
-- Nanti untuk ekspedisi cukup: alter type rate_type add value 'delivery_small';

-- Kode tiket yang mudah dibaca: RR-261207-0001 / SV-261207-0001
create sequence consultation_code_seq;
create sequence service_code_seq;

-- =====================================================================
-- A. WILAYAH & ZONA TARIF
-- =====================================================================

create table provinces (
  code text primary key,                 -- kode Kemendagri, mis. '32'
  name text not null
);

-- Zona = kelompok KECAMATAN dengan ongkos yang sama (diatur dari workshop).
-- requires_confirmation = true → ongkos tidak ditampilkan otomatis,
-- admin cek dulu (untuk lokasi jauh / akses sulit). Anti-rugi.
create table zones (
  id                    uuid primary key default gen_random_uuid(),
  name                  text unique not null,  -- 'Zona 1 (0–10 km)', 'Zona 2 (10–20 km)', ...
  description           text,
  requires_confirmation boolean not null default false,
  sort_order            int not null default 0,
  is_active             boolean not null default true
);

create table regencies (                 -- kabupaten / kota
  code          text primary key,        -- kode Kemendagri, mis. '32.01' = Kab. Bogor
  province_code text not null references provinces(code),
  name          text not null,
  type          text not null check (type in ('kabupaten', 'kota')),
  is_served     boolean not null default false
);

create table districts (                 -- kecamatan → penentu zona & ongkos
  code         text primary key,         -- mis. '32.01.13' = Bojonggede
  regency_code text not null references regencies(code),
  name         text not null,
  zone_id      uuid references zones(id) on delete set null,  -- null = belum diatur → wajib konfirmasi admin
  is_served    boolean not null default true
);
create index on districts (regency_code);
create index on districts (zone_id);

-- Kode pos valid per kecamatan → validasi alamat & deteksi kecamatan otomatis
create table district_postal_codes (
  district_code text not null references districts(code) on delete cascade,
  postal_code   text not null,
  primary key (district_code, postal_code)
);
create index on district_postal_codes (postal_code);

-- Kecamatan yang dilayani tapi belum masuk zona (cek di dashboard admin)
create view unassigned_districts as
select d.code, d.name, r.type, r.name as regency
from districts d join regencies r on r.code = d.regency_code
where d.is_served and r.is_served and d.zone_id is null
order by d.code;

-- Tarif per zona per jenis biaya, dengan riwayat (effective_from).
--   service_visit   : ongkos datang ke lokasi
--   service_minimum : biaya minimum pekerjaan service di zona itu
--   survey          : biaya survey (untuk design & build, kalau dipakai)
create table zone_rates (
  id             uuid primary key default gen_random_uuid(),
  zone_id        uuid not null references zones(id) on delete cascade,
  rate_type      rate_type not null,
  amount         numeric(14,2) not null check (amount >= 0),
  effective_from date not null default current_date,
  is_active      boolean not null default true,
  created_at     timestamptz not null default now(),
  unique (zone_id, rate_type, effective_from)
);

-- Tarif aktif terbaru per zona & jenis
create view current_zone_rates as
select distinct on (zone_id, rate_type)
  zone_id, rate_type, amount, effective_from
from zone_rates
where is_active and effective_from <= current_date
order by zone_id, rate_type, effective_from desc;

-- Satu panggilan untuk form service: cek kecamatan + kode pos, kembalikan ongkos.
-- Kalau kecamatan belum punya zona / zona wajib konfirmasi / tarif belum diisi,
-- visit_fee = null dan requires_confirmation = true → TIDAK ada harga yang
-- dijanjikan ke customer sebelum admin cek.
create or replace function public.get_service_quote(p_district text, p_postal text)
returns table (
  district_ok           boolean,
  postal_ok             boolean,
  zone_id               uuid,
  visit_fee             numeric,
  minimum_charge        numeric,
  requires_confirmation boolean
)
language sql stable security definer set search_path = public as $$
  with d as (
    select d.code, d.zone_id
    from districts d join regencies r on r.code = d.regency_code
    where d.code = p_district and d.is_served and r.is_served
  ),
  z as (select * from zones where id = (select zone_id from d) and is_active),
  v as (select amount from current_zone_rates where zone_id = (select id from z) and rate_type = 'service_visit'),
  m as (select amount from current_zone_rates where zone_id = (select id from z) and rate_type = 'service_minimum')
  select
    exists (select 1 from d),
    exists (select 1 from district_postal_codes where district_code = p_district and postal_code = p_postal),
    (select id from z),
    case when coalesce((select requires_confirmation from z), true) then null else (select amount from v) end,
    case when coalesce((select requires_confirmation from z), true) then null else (select amount from m) end,
    coalesce((select requires_confirmation from z), true) or (select amount from v) is null;
$$;

-- =====================================================================
-- B. CUSTOMER & ALAMAT
-- =====================================================================

-- Tanpa login: customer dikenali dari nomor HP (dinormalisasi ke 62xxxx).
create table customers (
  id         uuid primary key default gen_random_uuid(),
  name       text not null,
  phone      text not null unique check (phone ~ '^62[0-9]{8,13}$'),
  email      text,
  notes      text,                       -- catatan admin
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Satu customer bisa punya banyak alamat (rumah, apartemen, kantor).
-- Kab/kota didapat dari kecamatan (district_code → regency_code).
-- lat/lng opsional (pin lokasi) — berguna untuk survey & rute nanti.
create table customer_addresses (
  id            uuid primary key default gen_random_uuid(),
  customer_id   uuid not null references customers(id) on delete cascade,
  label         text,                    -- 'Rumah', 'Apartemen'
  district_code text not null references districts(code),
  address_line  text not null,           -- jalan, no, RT/RW, blok, nama gedung/unit
  postal_code   text not null check (postal_code ~ '^[0-9]{5}$'),
  latitude      numeric(9,6),
  longitude     numeric(9,6),
  created_at    timestamptz not null default now()
);
create index on customer_addresses (customer_id);
create index on customer_addresses (district_code);

-- =====================================================================
-- C. KATALOG & HARGA (konsultasi desain)
-- =====================================================================

create table rooms (
  id          uuid primary key default gen_random_uuid(),
  slug        text unique not null,
  name        text not null,
  description text,
  cover_path  text,                      -- foto kartu "pilih ruangan" (diganti admin)
  cover_alt   text,
  sort_order  int  not null default 0,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now()
);

-- Jenis item: Kitchen Set, Lemari, Wall Panel, Meja, Backdrop TV, dst.
-- Juga dipakai di form service ("furniture apa yang rusak?").
create table item_categories (
  id                 uuid primary key default gen_random_uuid(),
  slug               text unique not null,
  name               text not null,
  pricing_method     pricing_method not null default 'per_meter_persegi',
  default_length_cm  int,                -- ukuran default (cm) yang terisi otomatis di langkah Ukuran & Estimasi
  default_width_cm   int,
  default_height_cm  int,
  has_inner_lining   boolean not null default true,
  description        text,
  cover_path         text,               -- foto kartu "pilih item" (diganti admin)
  cover_alt          text,
  sort_order         int not null default 0,
  is_active          boolean not null default true
);

-- Isi paket per ruangan (admin pilih item apa saja yang termasuk). Ruangan/item baru
-- dibuat admin di menu Ruangan & Item; is_active = false → tidak tampil di website.
create table room_item_categories (
  room_id          uuid not null references rooms(id) on delete cascade,
  item_category_id uuid not null references item_categories(id) on delete cascade,
  sort_order       int not null default 0,
  primary key (room_id, item_category_id)
);

-- 1 model = 1 SET desain (satu proyek/konsep), bisa berisi beberapa item & beberapa foto.
-- Contoh: "Hangat Kayu Natural" = ruang keluarga berisi wallpanel + credenza + lemari display + meja.
create table design_models (
  id          uuid primary key default gen_random_uuid(),
  room_id     uuid references rooms(id) on delete set null,  -- tampil di jalur Per Ruangan (null = per item saja)
  slug        text unique not null,
  name        text not null,
  description text,
  style       text,
  sort_order  int not null default 0,
  is_active   boolean not null default false,  -- baru boleh aktif kalau sudah punya foto
  created_at  timestamptz not null default now()
);
create index on design_models (room_id) where is_active;

-- Item yang ada di dalam set → model juga tampil di jalur Per Item untuk item tsb.
-- Ukuran default per item di set ini (prefill langkah "Ukuran & Estimasi").
create table design_model_items (
  model_id          uuid not null references design_models(id) on delete cascade,
  item_category_id  uuid not null references item_categories(id) on delete restrict,
  default_length_cm int,
  default_width_cm  int,
  default_height_cm int,
  sort_order        int not null default 0,
  primary key (model_id, item_category_id)
);
create index on design_model_items (item_category_id);

-- Foto set (jadi slide di Konsultasi › Pilihanmu). item_category_id = item yang
-- terlihat di foto → foto itu jadi cover saat customer datang dari item tsb.
create table design_model_images (
  id               uuid primary key default gen_random_uuid(),
  model_id         uuid not null references design_models(id) on delete cascade,
  item_category_id uuid references item_categories(id) on delete set null,  -- null = keseluruhan set
  storage_path     text not null,       -- foto penuh (webp ±1600px) untuk lightbox
  thumb_path       text,                -- thumbnail (webp ±600px) untuk grid & kartu; hemat egress
  alt              text,
  is_cover         boolean not null default false,
  sort_order       int not null default 0
);
create index on design_model_images (model_id, sort_order);

-- Model tidak boleh diaktifkan tanpa foto
create or replace function public.check_model_has_photo()
returns trigger language plpgsql as $$
begin
  if new.is_active and not exists (select 1 from design_model_images where model_id = new.id) then
    raise exception 'Model "%" belum punya foto, upload minimal 1 foto sebelum ditampilkan', new.name;
  end if;
  return new;
end; $$;
create trigger trg_model_has_photo before insert or update of is_active on design_models
for each row execute function check_model_has_photo();

-- Data siap pakai untuk website: model aktif + foto berurutan (cover dulu)
create view public_model_cards with (security_invoker = true) as
select m.id, m.slug, m.name, m.style, m.room_id,
       array(select i.item_category_id from design_model_items i where i.model_id = m.id) as item_ids,
       (select jsonb_agg(jsonb_build_object('path', p.storage_path, 'thumb', coalesce(p.thumb_path, p.storage_path), 'alt', p.alt, 'item', p.item_category_id)
                         order by p.is_cover desc, p.sort_order)
          from design_model_images p where p.model_id = m.id) as photos
from design_models m
where m.is_active;
-- maksimal satu foto cover per model
create unique index one_cover_per_model on design_model_images (model_id) where is_cover;

-- Tombol "Jadikan cover" di admin: lepas cover lama lalu pasang yang baru (atomik)
create or replace function public.set_model_cover(p_image uuid)
returns void language plpgsql security invoker as $$
declare v_model uuid;
begin
  select model_id into v_model from design_model_images where id = p_image;
  update design_model_images set is_cover = false where model_id = v_model and is_cover;
  update design_model_images set is_cover = true  where id = p_image;
end; $$;

create table materials (
  id          uuid primary key default gen_random_uuid(),
  slug        text unique not null,
  name        text not null,
  description text,
  fit_for     text,                      -- "lemari, rak buku, rangka furnitur"
  pros        text[],
  cons        text[],
  image_path  text,                      -- foto tampilan (kartu bahan)
  image_alt   text,
  sample_image_path text,                -- foto sampel potongan material (opsional)
  sort_order  int not null default 0,
  is_active   boolean not null default true
);

create table material_prices (
  id                 uuid primary key default gen_random_uuid(),
  material_id        uuid not null references materials(id) on delete cascade,
  item_category_id   uuid references item_categories(id) on delete cascade,
  price_per_unit     numeric(14,2) not null check (price_per_unit >= 0),
  no_lining_discount numeric(14,2) not null default 0,
  effective_from     date not null default current_date,
  is_active          boolean not null default true,
  created_at         timestamptz not null default now(),
  unique nulls not distinct (material_id, item_category_id, effective_from)
);

-- ---------------------------------------------------------------------
-- HARGA KHUSUS PER ITEM
-- material_prices.item_category_id = null → harga UMUM material.
-- material_prices.item_category_id = item → harga KHUSUS item itu (dipakai apa
--   adanya; contoh wallpanel multiplek Rp1.800.000/m², tidak dipotong lagi).
-- Tanpa harga khusus → harga umum, dipotong no_lining_discount kalau item tanpa
--   lapisan dalam. Tanpa harga sama sekali → "Menyusul".
-- ---------------------------------------------------------------------
-- Harga aktif terbaru per (material, item). item_category_id null = harga umum.
create view public.current_material_prices with (security_invoker = true) as
select distinct on (material_id, item_category_id)
  id, material_id, item_category_id, price_per_unit, no_lining_discount, effective_from
from public.material_prices
where is_active and effective_from <= current_date
order by material_id, item_category_id, effective_from desc;

-- Harga satuan final untuk satu material + satu item
create or replace function public.get_unit_price(p_material uuid, p_item uuid)
returns table (
  unit_price      numeric,   -- harga yang dipakai di estimasi (null = menyusul)
  base_price      numeric,   -- harga sebelum potongan
  discount        numeric,   -- potongan yang diterapkan
  is_special      boolean,   -- true = harga khusus item
  pricing_method  pricing_method
)
language sql stable security invoker set search_path = public as $$
  with it as (
    select id, has_inner_lining, pricing_method from item_categories where id = p_item
  ),
  special as (
    select * from current_material_prices where material_id = p_material and item_category_id = p_item
  ),
  general as (
    select * from current_material_prices where material_id = p_material and item_category_id is null
  ),
  chosen as (
    select s.price_per_unit, s.no_lining_discount, true as is_special from special s
    union all
    select g.price_per_unit, g.no_lining_discount, false from general g where not exists (select 1 from special)
  )
  select
    c.price_per_unit - case when (select has_inner_lining from it) then 0 else c.no_lining_discount end,
    c.price_per_unit,
    case when (select has_inner_lining from it) then 0 else c.no_lining_discount end,
    c.is_special,
    (select pricing_method from it)
  from chosen c;
$$;

-- Matriks harga: setiap item aktif × material aktif → harga final & sumbernya.
-- Dipakai halaman Konsultasi (sekali ambil) dan panel admin (pratinjau).
create view public.price_matrix with (security_invoker = true) as
select
  i.id   as item_category_id, i.slug as item_slug, i.name as item_name,
  i.pricing_method, i.has_inner_lining,
  m.id   as material_id,      m.slug as material_slug, m.name as material_name,
  coalesce(s.price_per_unit, g.price_per_unit)                                  as base_price,
  case when s.id is not null then 'khusus' when g.id is not null then 'umum' end as price_source,
  case
    when s.id is not null then s.price_per_unit - case when i.has_inner_lining then 0 else s.no_lining_discount end
    when g.id is not null then g.price_per_unit - case when i.has_inner_lining then 0 else g.no_lining_discount end
  end as unit_price
from item_categories i
cross join materials m
left join current_material_prices s on s.material_id = m.id and s.item_category_id = i.id
left join current_material_prices g on g.material_id = m.id and g.item_category_id is null
where i.is_active and m.is_active;

-- Slot foto tetap di halaman publik (hero, banner). Admin mengganti foto per slot.
create table site_media (
  slot         text primary key,         -- 'main_1', 'beranda_hero', ...
  label        text not null,            -- nama yang tampil di admin
  page         text not null,            -- 'Tampilan Awal', 'Beranda', 'Konsultasi'
  aspect_ratio text not null default '4:3',
  storage_path text,                     -- null = pakai foto bawaan
  alt          text,
  updated_at   timestamptz not null default now(),
  updated_by   uuid references auth.users(id) on delete set null
);

create table app_settings (
  key        text primary key,
  value      jsonb not null,
  updated_at timestamptz not null default now()
);

-- =====================================================================
-- D. KONSULTASI DESAIN
-- =====================================================================

create table consultations (
  id              uuid primary key default gen_random_uuid(),
  code            text unique not null default
                    'RR-' || to_char(now() at time zone 'Asia/Jakarta', 'YYMMDD')
                    || '-' || lpad(nextval('consultation_code_seq')::text, 4, '0'),
  customer_id     uuid references customers(id) on delete set null,
  address_id      uuid references customer_addresses(id) on delete set null,
  service         design_service_type not null default 'design_build',
  mode            consultation_mode,
  room_id         uuid references rooms(id) on delete set null,
  model_id        uuid references design_models(id) on delete set null,
  material_id     uuid references materials(id) on delete set null,
  notes           text,
  estimated_total numeric(14,2),         -- null = ada harga yang masih menyusul
  status          lead_status not null default 'baru',
  source          text,
  admin_notes     text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index on consultations (status, created_at desc);

create table consultation_items (
  id                uuid primary key default gen_random_uuid(),
  consultation_id   uuid not null references consultations(id) on delete cascade,
  item_category_id  uuid references item_categories(id) on delete set null,
  model_id          uuid references design_models(id) on delete set null,
  material_id       uuid references materials(id) on delete set null,
  item_name         text not null,       -- snapshot: 'Credenza / Bufet TV'
  model_name        text,                -- snapshot (null untuk konsultasi custom)
  material_name     text,                -- snapshot (null kalau belum pilih bahan)
  pricing_method    pricing_method not null,
  length_cm         int,
  height_cm         int,
  width_cm          int,
  has_inner_lining  boolean not null default true,
  quantity          int not null default 1 check (quantity > 0),
  billable_qty      numeric(10,2) not null,
  unit_price        numeric(14,2) not null,
  discount_per_unit numeric(14,2) not null default 0,
  subtotal          numeric(14,2) not null
);
create index on consultation_items (consultation_id);

-- =====================================================================
-- E. SERVICE FURNITURE
-- =====================================================================
-- Alur: customer isi form (nama, HP, kab/kota, alamat, kode pos, furniture,
-- keluhan, perkiraan kerusakan) → upload foto → submit → WhatsApp.
-- Admin menilai foto → tetapkan tingkat kerusakan & estimasi biaya.

create table service_requests (
  id                     uuid primary key default gen_random_uuid(),
  code                   text unique not null default
                           'SV-' || to_char(now() at time zone 'Asia/Jakarta', 'YYMMDD')
                           || '-' || lpad(nextval('service_code_seq')::text, 4, '0'),
  customer_id            uuid not null references customers(id) on delete restrict,
  address_id             uuid not null references customer_addresses(id) on delete restrict,
  item_category_id       uuid references item_categories(id) on delete set null,
  item_description       text,           -- "lemari 3 pintu, engsel lepas", merk, umur
  problem_description    text not null,
  material_guess         text,           -- kalau customer tahu (opsional)

  -- Tingkat kerusakan: versi customer (perkiraan) vs versi admin (final)
  damage_level_customer  damage_level not null default 'belum_dinilai',
  damage_level_admin     damage_level not null default 'belum_dinilai',

  -- Ongkos ke lokasi. SAAT INI TIDAK DITAMPILKAN ke customer; admin mengisi
  -- visit_fee_final setelah menghubungi customer. Kolom lain disiapkan untuk
  -- kalau nanti tarif zona ditampilkan otomatis.
  zone_id                uuid references zones(id) on delete set null,
  visit_fee_quoted       numeric(14,2),  -- yang ditampilkan ke customer (null = menunggu konfirmasi)
  minimum_charge         numeric(14,2),  -- biaya minimum zona saat submit
  fee_needs_confirmation boolean not null default false,
  visit_fee_final        numeric(14,2),  -- yang disepakati admin & customer
  -- Biaya perbaikan diisi admin setelah menilai foto / survey
  repair_cost_min        numeric(14,2),
  repair_cost_max        numeric(14,2),

  preferred_date         date,
  scheduled_at           timestamptz,
  status                 service_status not null default 'draft',
  admin_notes            text,
  submitted_at           timestamptz,    -- terisi saat status draft → baru
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now()
);
create index on service_requests (status, created_at desc);
create index on service_requests (customer_id);

create table service_request_photos (
  id                 uuid primary key default gen_random_uuid(),
  service_request_id uuid not null references service_requests(id) on delete cascade,
  storage_path       text not null unique,   -- service/<request_id>/<uuid>.webp
  thumb_path         text,
  caption            text,                   -- "bagian engsel", "tampak depan"
  width              int,
  height             int,
  size_bytes         int,
  sort_order         int not null default 0,
  created_at         timestamptz not null default now()
);
create index on service_request_photos (service_request_id);

-- Maksimal 8 foto per permintaan
create or replace function public.limit_service_photos()
returns trigger language plpgsql as $$
begin
  if (select count(*) from service_request_photos
      where service_request_id = new.service_request_id) >= 8 then
    raise exception 'Maksimal 8 foto per permintaan service';
  end if;
  return new;
end; $$;

create trigger trg_limit_service_photos
before insert on service_request_photos
for each row execute function limit_service_photos();

-- =====================================================================
-- F. PORTOFOLIO
-- =====================================================================

create table projects (
  id           uuid primary key default gen_random_uuid(),
  slug         text unique not null,
  title        text not null,
  location     text,
  room_id      uuid references rooms(id) on delete set null,
  description  text,
  cover_path   text,
  completed_at date,
  is_published boolean not null default false,
  sort_order   int not null default 0,
  created_at   timestamptz not null default now()
);

create table project_images (
  id           uuid primary key default gen_random_uuid(),
  project_id   uuid not null references projects(id) on delete cascade,
  storage_path text not null,
  thumb_path   text,
  alt          text,
  sort_order   int not null default 0
);

-- =====================================================================
-- G. ADMIN, TRIGGER, RLS, STORAGE
-- =====================================================================

create table admins (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  name       text,
  created_at timestamptz not null default now()
);

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from admins where user_id = auth.uid());
$$;

create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end; $$;

create trigger trg_customers_updated        before update on customers        for each row execute function touch_updated_at();
create trigger trg_consultations_updated    before update on consultations    for each row execute function touch_updated_at();
create trigger trg_service_requests_updated before update on service_requests for each row execute function touch_updated_at();

-- Aktifkan RLS di semua tabel
do $$
declare t text;
begin
  foreach t in array array[
    'provinces','zones','regencies','districts','district_postal_codes','zone_rates',
    'customers','customer_addresses',
    'rooms','item_categories','room_item_categories','design_models','design_model_items',
    'design_model_images','materials','material_prices','site_media','app_settings',
    'consultations','consultation_items',
    'service_requests','service_request_photos',
    'projects','project_images','admins'
  ] loop
    execute format('alter table %I enable row level security', t);
    if t <> 'admins' then
      execute format(
        'create policy "admin all %1$s" on %1$I for all using (is_admin()) with check (is_admin())', t);
    end if;
  end loop;
end $$;

create policy "admin read self" on admins for select using (user_id = auth.uid());

-- Publik hanya boleh BACA data referensi & katalog aktif
create policy "public read provinces"   on provinces            for select using (true);
create policy "public read regencies"   on regencies            for select using (is_served);
create policy "public read districts"   on districts            for select using (is_served);
create policy "public read postcodes"   on district_postal_codes for select using (true);
-- zones & zone_rates TIDAK dibuka ke publik (tarif belum ditampilkan).
-- get_service_quote() tetap bisa dipanggil karena security definer.
create policy "public read rooms"       on rooms                for select using (is_active);
create policy "public read categories"  on item_categories      for select using (is_active);
create policy "public read room_items"  on room_item_categories for select using (true);
create policy "public read models"      on design_models        for select using (is_active);
create policy "public read model_imgs"  on design_model_images  for select
  using (exists (select 1 from design_models m where m.id = model_id and m.is_active));
create policy "public read model_items" on design_model_items   for select
  using (exists (select 1 from design_models m where m.id = model_id and m.is_active));
create policy "public read materials"   on materials            for select using (is_active);
create policy "public read prices"      on material_prices      for select using (is_active);
create policy "public read settings"    on app_settings         for select using (true);
create policy "public read site_media"  on site_media           for select using (true);
create policy "public read projects"    on projects             for select using (is_published);
create policy "public read project_img" on project_images       for select
  using (exists (select 1 from projects p where p.id = project_id and p.is_published));

-- PENTING: customers, customer_addresses, consultations, service_requests,
-- dan foto service TIDAK punya policy untuk anon. Data pribadi (nama, HP,
-- alamat) hanya ditulis lewat Server Action Next.js dengan service role key
-- dan hanya bisa dibaca admin.

-- Storage
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('catalog',   'catalog',   true,  5242880,  array['image/jpeg','image/png','image/webp']),
  ('portfolio', 'portfolio', true,  5242880,  array['image/jpeg','image/png','image/webp']),
  ('service',   'service',   false, 10485760, array['image/jpeg','image/png','image/webp','image/heic','image/heif'])
on conflict (id) do nothing;

create policy "admin write public buckets" on storage.objects for all
  using (bucket_id in ('catalog','portfolio') and public.is_admin())
  with check (bucket_id in ('catalog','portfolio') and public.is_admin());

create policy "admin read service photos" on storage.objects for select
  using (bucket_id = 'service' and public.is_admin());
-- Customer upload ke bucket 'service' memakai signed upload URL dari server
-- (createSignedUploadUrl), jadi tidak perlu policy insert untuk anon.

-- =====================================================================
-- H. PERAWATAN (Free Plan)
-- =====================================================================

-- Draft service yang ditinggal customer di tengah jalan (> N jam).
-- Dipanggil route /api/cron/cleanup (Vercel Cron, pakai service role):
--   1) ambil daftar ini  2) hapus file di Storage lewat API  3) hapus barisnya.
-- File Storage tidak dihapus dari SQL (harus lewat Storage API).
create or replace function public.stale_service_drafts(p_hours int default 24)
returns table (request_id uuid, code text, photo_paths text[])
language sql stable security definer set search_path = public as $$
  select r.id, r.code,
         array(select x from service_request_photos p
                 cross join lateral unnest(array[p.storage_path, p.thumb_path]) as x
               where p.service_request_id = r.id and x is not null) as photo_paths
  from service_requests r
  where r.status = 'draft' and r.created_at < now() - make_interval(hours => p_hours);
$$;
revoke execute on function public.stale_service_drafts(int) from public, anon, authenticated;

-- Pantau kuota Free Plan (database 500 MB). Jalankan di SQL Editor: select * from db_usage();
create or replace function public.db_usage()
returns table (item text, size text)
language sql stable security definer set search_path = public as $$
  select 'DATABASE TOTAL', pg_size_pretty(pg_database_size(current_database()))
  union all
  (select c.relname::text, pg_size_pretty(pg_total_relation_size(c.oid))
   from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind = 'r'
   order by pg_total_relation_size(c.oid) desc);
$$;
revoke execute on function public.db_usage() from public, anon, authenticated;

-- Keep-alive: Free Plan di-pause setelah 1 minggu tanpa aktivitas.
-- Route /api/health (Vercel Cron 1x/hari) cukup memanggil rpc('ping').
create or replace function public.ping()
returns text language sql stable as $$ select 'ok'::text $$;

-- Catatan: ekspedisi PT Cakra Bahtera Sejati nanti dibuat di project Supabase
-- terpisah dan terhubung lewat API/webhook (lihat README).

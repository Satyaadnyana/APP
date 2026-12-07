-- =====================================================================
-- RAKIT RUANG — Migrasi 06: harga khusus per item
--
-- Untuk database yang SUDAH dipasang dengan file 01–05.
-- (Instalasi baru tidak perlu file ini: 01 & 02 sudah berisi perubahan yang sama.)
-- Aman dijalankan ulang.
--
-- Aturan harga (dipakai website & admin):
--   1. Ada harga KHUSUS untuk (material, item)  → pakai harga itu apa adanya.
--      Contoh: wallpanel multiplek Rp1.800.000/m², TIDAK dipotong lagi.
--   2. Tidak ada harga khusus → pakai harga UMUM material,
--      dipotong no_lining_discount kalau item tanpa lapisan dalam.
--   3. Tidak ada harga sama sekali → "Menyusul".
-- (Harga khusus tetap punya kolom no_lining_discount; isi 0 = harga final.)
-- =====================================================================

-- Harga aktif terbaru per (material, item). item_category_id null = harga umum.
create or replace view public.current_material_prices with (security_invoker = true) as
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
create or replace view public.price_matrix with (security_invoker = true) as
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

-- Data: harga khusus wallpanel multiplek Rp1.800.000/m², tanpa potongan
insert into material_prices (material_id, item_category_id, price_per_unit, no_lining_discount)
select m.id, c.id, 1800000, 0
from materials m, item_categories c
where m.slug = 'multiplek' and c.slug = 'wallpanel'
on conflict (material_id, item_category_id, effective_from)
do update set price_per_unit = excluded.price_per_unit, no_lining_discount = excluded.no_lining_discount, is_active = true;

-- Cek: wallpanel multiplek harus 1.800.000 (khusus), meja tengah 2.700.000 (umum − potongan)
select item_name, material_name, price_source, base_price, unit_price
from price_matrix
where material_slug = 'multiplek'
order by item_name;

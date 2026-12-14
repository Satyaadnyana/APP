-- =====================================================================
-- RAKIT RUANG — Migrasi 08: semua item dihitung per m²
--
-- Cara hitung "per meter lari" (hanya sisi terpanjang) tidak dipakai lagi.
-- Semua item non-unit dihitung per m²: 2 sisi terpanjang dari P/L/T,
-- sisi di bawah 1 m dihitung 1 m.
--   Contoh: 150 × 50 × 250 cm → 2,5 × 1,5 = 3,75 m² × harga
--           50 × 60 × 200 cm  → 2 × 1     = 2 m²    × harga
--
-- Lead lama TIDAK diubah (billable_qty & pricing_method tersimpan apa adanya).
-- Aman dijalankan ulang.
-- =====================================================================

update public.item_categories
set pricing_method = 'per_meter_persegi'
where pricing_method = 'per_meter_lari';

alter table public.item_categories
  alter column pricing_method set default 'per_meter_persegi';

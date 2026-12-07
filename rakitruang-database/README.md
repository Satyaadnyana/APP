# Database Rakit Ruang — Supabase Free Plan

Paket ini membangun seluruh database website Rakit Ruang (konsultasi desain, service furniture, katalog, portofolio, panel admin) di **satu project Supabase gratis**.

## Isi paket

| File | Isi | Kapan dijalankan |
|---|---|---|
| `01_schema.sql` | Semua tabel, fungsi, view, Row Level Security, 3 bucket Storage | Sekali, pertama |
| `02_seed_data.sql` | 5 material + harga multiplek (umum Rp3,3 jt + khusus wallpanel Rp1,8 jt), 10 jenis item, 4 ruangan + isi paket, 4 zona (tanpa tarif), 8 slot foto, pengaturan | Sekali, setelah 01 |
| `03_seed_wilayah.sql` | 14 kab/kota, 185 kecamatan, 597 pasangan kode pos Jabodetabek (Kepmendagri 2025) | Sekali, setelah 02 |
| `04_setup_admin.sql` | Daftarkan akun admin + nomor WhatsApp | Setelah membuat user admin, bisa diulang |
| `05_verify.sql` | Cek semua terpasang benar (hanya membaca) | Terakhir, kapan saja |
| `06_harga_khusus_item.sql` | **Migrasi**: harga khusus per item | **Hanya** untuk database yang sudah dipasang sebelum fitur ini. Instalasi baru tidak perlu (sudah ada di 01 & 02). Aman diulang |
| `07_app_access.sql` | Role `app_writer` untuk server Next.js (lewat pooler), policy RLS-nya, audit log `ops.audit_log`, pengaturan footer | Sekali, setelah 05 (ganti `<PASSWORD_APP>` dulu, jangan commit password). Aman diulang |

Semua file sudah diuji berurutan di PostgreSQL dengan simulasi role Supabase (`anon`, `authenticated`, `service_role`).

---

## Langkah pemasangan

### 1. Buat project
1. Buka supabase.com → **New project**.
2. Region: **Southeast Asia (Singapore)** — paling dekat dengan Jabodetabek.
3. Simpan **Database password** di tempat aman.

### 2. Jalankan SQL berurutan
Dashboard → **SQL Editor** → **New query** → tempel isi file → **Run**. Urutan wajib:

1. `01_schema.sql`
2. `02_seed_data.sql`
3. `03_seed_wilayah.sql`

Kalau ada error di tengah, jangan jalankan file berikutnya. Paling mudah: hapus project dan ulang dari awal (masih kosong, tidak ada yang hilang).

### 3. Buat akun admin
1. **Authentication → Users → Add user → Create new user**. Isi email & password, centang **Auto Confirm User**.
2. Buka `04_setup_admin.sql`, ganti 3 nilai bertanda `GANTI`, lalu Run.
3. Hasil terakhir harus menampilkan 1 baris berisi email admin.

### 4. Matikan pendaftaran publik
Di menu **Authentication** (bagian pengaturan Sign In / Providers), matikan opsi **Allow new users to sign up**. Letak menunya bisa sedikit berbeda tergantung versi dashboard. Website ini tidak punya login customer; hanya admin yang dibuat manual.

### 5. Verifikasi
Jalankan `05_verify.sql` blok per blok. Yang harus terlihat:
- Blok A: angka di kolom `hasil` sama dengan `harusnya` (tabel 25, kecamatan 185, kode pos 597, material 5, harga material 2, dst.).
- Blok B & C: **0 baris** (semua tabel ber-RLS, data pribadi tidak terbuka).
- Blok D: 9 fungsi.
- Blok F: wallpanel multiplek 1.800.000 (`khusus`), meja tengah 2.700.000 (`umum`, sudah dipotong).

### 6. Akses aplikasi web
Jalankan `07_app_access.sql` setelah mengganti `<PASSWORD_APP>`. Langkah lengkap ada di `../rakitruang-web/README.md` bagian Deploy.

### 7. Ambil kunci untuk Next.js
**Project Settings → API**. Simpan di `.env.local` (lokal) dan **Vercel → Settings → Environment Variables**:

```
NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...      # aman di browser
SUPABASE_SERVICE_ROLE_KEY=eyJ...          # RAHASIA: hanya di server, jangan pakai prefix NEXT_PUBLIC_
DATABASE_URL=postgresql://app_writer.<ref>:<PASSWORD_APP>@...pooler.supabase.com:6543/postgres  # RAHASIA, dari 07
CRON_SECRET=string-acak-panjang           # untuk route cron
```

---

## Peta database

**Katalog (dibaca publik, diubah admin)**
- `rooms` → ruangan; `item_categories` → jenis item (cara hitung, lapisan dalam, ukuran default)
- `room_item_categories` → item apa saja dalam paket satu ruangan
- `design_models` → **1 model = 1 set desain**; `design_model_items` → item dalam set; `design_model_images` → foto set (slide), tiap foto bisa ditandai item yang terlihat
- `materials` + `material_prices` → harga per meter. Baris dengan `item_category_id` kosong = **harga umum** material; baris berisi item = **harga khusus** item itu.
- View `current_material_prices` → harga aktif terbaru; view `price_matrix` → harga final setiap item × material beserta sumbernya (`khusus`/`umum`); fungsi `get_unit_price(material, item)` → harga satu kombinasi.
- `projects` + `project_images` → portofolio; `site_media` → 8 slot foto halaman; `app_settings` → no. WhatsApp dll.
- View `public_model_cards` → model aktif + foto urut (cover dulu), siap dipakai website.

**Data customer (tertutup, hanya admin & server)**
- `customers` (dikenali dari nomor HP) → `customer_addresses` (kecamatan + kode pos)
- `consultations` + `consultation_items` → lead konsultasi (kode `RR-…`), harga disalin saat itu
- `service_requests` + `service_request_photos` → permintaan service (kode `SV-…`)

**Wilayah & ongkos**
- `regencies` → `districts` → `district_postal_codes`; `zones` + `zone_rates`
- **Tarif zona sengaja kosong** dan tidak dibaca publik. Website tidak menampilkan ongkos; admin mengabarkan lewat WhatsApp dan mengisi `visit_fee_final`.

**Aturan harga per meter (sama di database, admin, dan website)**
1. Ada harga **khusus** untuk material + item → dipakai **apa adanya**. Contoh: wallpanel multiplek Rp1.800.000/m², tidak dipotong Rp600 rb.
2. Tidak ada harga khusus → harga **umum** material; item tanpa lapisan dalam dipotong `no_lining_discount` (multiplek −Rp600 rb → Rp2.700.000).
3. Tidak ada harga sama sekali → website menampilkan "Menyusul".

Harga tersimpan dengan tanggal berlaku (`effective_from`): perubahan harga cukup menambah baris baru atau mengubah baris lewat admin, dan website langsung membaca harga terbaru dari `price_matrix`. Estimasi yang sudah terkirim tidak berubah karena harganya disalin ke `consultation_items`.

**Aturan yang dijaga database (bukan cuma tampilan)**
- Pengunjung hanya bisa *membaca* katalog aktif. Menulis lead/service hanya lewat server (service role).
- Model tidak bisa diaktifkan tanpa foto; hanya 1 foto cover per model (`set_model_cover()`).
- Maksimal 8 foto per permintaan service.
- Kode pos dicocokkan dengan kecamatan (`get_service_quote()`).

---

## Batasan Free Plan & cara menyiasatinya

| Batas | Risiko | Yang sudah disiapkan |
|---|---|---|
| Database 500 MB | Sangat aman — instalasi awal ±9 MB | `select * from db_usage();` untuk memantau |
| Storage 1 GB | Foto HP 3–10 MB cepat penuh | Kompres di browser ke WebP: foto penuh ±1600 px (±300 KB) + thumbnail ±600 px (±50 KB). Batas file per bucket: 5 MB katalog, 10 MB service |
| Egress 5 GB / bulan | Foto adalah pemakai terbesar | Grid & kartu pakai `thumb_path`; foto penuh hanya di lightbox. Upload dengan `cacheControl: '31536000'` supaya tersaji dari CDN (kuota cached egress terpisah 5 GB) |
| Tidak ada transformasi gambar | Tidak bisa resize otomatis di Supabase | Resize dilakukan di browser sebelum upload (`browser-image-compression`) |
| Project di-**pause** setelah 1 minggu tanpa aktivitas | Website mati kalau sepi | Vercel Cron harian memanggil `rpc('ping')` |
| Tidak ada backup otomatis | Data hilang kalau salah hapus | Backup manual mingguan (lihat bawah) |
| Maks 2 project aktif | Cukup: Rakit Ruang + nanti ekspedisi | Ekspedisi dibuat sebagai project terpisah |

### Keep-alive & pembersihan (Vercel Cron)
`vercel.json`:
```json
{
  "crons": [
    { "path": "/api/health",        "schedule": "0 1 * * *" },
    { "path": "/api/cron/cleanup",  "schedule": "30 1 * * *" }
  ]
}
```
- `/api/health` → `await supabase.rpc('ping')` (anon key cukup).
- `/api/cron/cleanup` → dengan service role: `rpc('stale_service_drafts', { p_hours: 24 })`, hapus file di `photo_paths` lewat `storage.from('service').remove(...)`, lalu hapus baris `service_requests`-nya. Cek header `Authorization: Bearer ${CRON_SECRET}`.

### Backup manual (mingguan)
Pakai Supabase CLI di laptop:
```
supabase login
supabase link --project-ref <ref-project>
supabase db dump --data-only -f backup-data-YYYYMMDD.sql
```
Simpan hasilnya di Google Drive. Foto di Storage bisa diunduh dari Dashboard → Storage bila perlu.

---

## Yang masih perlu diisi nanti (lewat panel admin)
- Harga 4 material selain multiplek, dan harga khusus item lain bila ada (`material_prices`)
- Tarif zona (`zone_rates`) + pembagian kecamatan ke zona — **dibahas Jumat**
- Foto: model desain, ruangan, item, material, portofolio, slot halaman
- Lokasi proyek portofolio, alamat workshop, jam operasional

## Kalau nanti perlu mengubah struktur
Jangan edit `01_schema.sql` lalu jalankan ulang di database yang sudah berisi data. Buat file migrasi baru bernomor berikutnya (contoh: `06_harga_khusus_item.sql`), berisi perubahan saja (`alter table …`, `create or replace view …`, `insert … on conflict`), lalu jalankan sekali. File 01–02 tetap diperbarui supaya instalasi baru langsung lengkap.

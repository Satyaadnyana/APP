# Rakit Ruang — Website & Panel Admin

Next.js 16 (App Router) + Supabase (Postgres, Auth, Storage), di-deploy ke Vercel.
Responsif untuk HP Android/iPhone, iPad/tablet, dan laptop berbagai ukuran.
Cara bangun sama dengan aplikasi jualbeliiapel: database hanya diakses server
(role `app_writer` lewat pooler), browser tidak pernah memegang kunci rahasia.

## Halaman

| URL | Isi |
|---|---|
| `/` | Halaman utama: 3 pilihan (Beranda, Konsultasi, Service) |
| `/beranda` | Profil, layanan, model desain, material, proses, portofolio, FAQ |
| `/konsultasi` | Wizard 5 langkah → estimasi harga → WhatsApp (lead `RR-…` tersimpan) |
| `/service` | Form service + upload foto → tiket `SV-…` → WhatsApp |
| `/admin` | Panel admin (login Supabase Auth, hanya email di tabel `admins`) |

Panel admin: Dashboard, Model Desain, Ruangan & Item, Material & Harga (termasuk harga khusus per item), Portofolio, Tampilan Situs (slot foto + pengaturan WhatsApp/footer), Lead Konsultasi, Service, Zona & Wilayah.

## Menjalankan lokal

```bash
cp .env.example .env.local   # isi nilainya; file ini TIDAK di-commit
npm install
npm run dev                  # http://localhost:3000
```

Prasyarat database: `../rakitruang-database/01`–`05` dan `07_app_access.sql` sudah dijalankan (lihat README di folder itu).

## Perintah

| Perintah | Fungsi |
|---|---|
| `npm run dev` | server development |
| `npm run build` | build production (juga membuat tipe `PageProps`) |
| `npm run lint` | ESLint (aturan React Compiler) |
| `npx tsc --noEmit` | cek tipe (jalankan `build` sekali dulu) |

## Deploy (sekali)

1. **Database**: buka `07_app_access.sql`, ganti `<PASSWORD_APP>` dengan password kuat
   (`openssl rand -hex 24`), jalankan di SQL Editor. **Jangan simpan file yang sudah berisi password**: kembalikan ke placeholder setelah dijalankan.
2. **Connection string**: Supabase → Connect → *Transaction pooler* (port 6543). Ganti user menjadi `app_writer.<project-ref>` dan password dengan password langkah 1.
3. **Supabase Auth**: matikan *Allow new users to sign up*. Admin dibuat manual lalu didaftarkan lewat `04_setup_admin.sql`.
4. **Vercel**: Import project, *Root Directory* = `rakitruang-web`. Isi Environment Variables (Production & Preview):
   - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY` (rahasia)
   - `DATABASE_URL` (rahasia, dari langkah 2)
   - `CRON_SECRET` (rahasia, `openssl rand -hex 32`)
   - **Jangan** isi `DEV_AUTH_BYPASS_EMAIL` di Vercel (khusus lokal; diabaikan di production).
5. **Cron** sudah ada di `vercel.json`:
   - `/api/health` setiap hari 01:00 UTC: ping database supaya project Supabase gratis tidak di-pause.
   - `/api/cron/cleanup` 01:30 UTC: hapus draft service > 24 jam yang tidak selesai upload, beserta fotonya.
6. Setelah deploy: login `/admin`, isi nomor WhatsApp admin di **Tampilan Situs**, lalu lengkapi harga, foto, dan zona (dashboard menampilkan daftar "Perlu dilengkapi").

## Cara kerja penting

- **Harga** dihitung ulang di server dari view `price_matrix` (harga khusus item → dipakai apa adanya; harga umum → dipotong bila item tanpa lapisan dalam). Angka dari browser tidak dipercaya.
- **Foto** dikompres di browser (WebP 1600 px + thumbnail 600 px; JPEG di Safari lama), diunggah langsung ke Supabase Storage lewat signed URL sekali pakai dari server. Foto service ada di bucket private; admin membukanya lewat tautan sementara 1 jam.
- **Audit**: setiap ubah/hapus dari admin tercatat di `ops.audit_log` (email admin + isi baris lama), bisa dipakai memulihkan data.
- **Spam**: form publik punya honeypot; tiket service baru masuk ke admin setelah foto selesai diunggah.

## Aturan rahasia

- Semua `.env*` diabaikan Git kecuali `.env.example`.
- Aktifkan pre-commit hook sekali dari folder `APP`: `git config core.hooksPath .githooks`. Hook menolak file env dan pola rahasia (password di connection string, JWT, `sb_secret_`, password asli di SQL).
- Nilai rahasia hanya di `.env.local` (lokal) dan Vercel → Settings → Environment Variables.

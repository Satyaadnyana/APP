# Rakit Ruang — Website & Panel Admin

Next.js 16 (App Router) + Supabase (Postgres, Auth, Storage), di-hosting di Cloudflare Workers.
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

## Deploy: Cloudflare Workers (sekali)

Hosting memakai Cloudflare Workers lewat adapter OpenNext (`wrangler.jsonc`, `open-next.config.ts`, `worker.ts`).
Gratis untuk usaha (100.000 request/hari), server dekat pengunjung Indonesia.

1. **Database**: `07_app_access.sql` sudah dijalankan dengan password kuat (lihat README database). Jangan simpan file berisi password asli.
2. **Cloudflare → Workers & Pages → Create → Import a repository** → pilih repo ini.
   - Project name: `rakitruang` (harus sama dengan `name` di `wrangler.jsonc`)
   - Root directory: `rakitruang-web`
   - Build command: `npx opennextjs-cloudflare build`
   - Deploy command: `npx opennextjs-cloudflare deploy`
   - **Build variables** (hanya yang publik): `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`
3. Setelah deploy pertama: **Settings → Variables and Secrets** → tambah sebagai **Secret**:
   `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `DATABASE_URL`, `CRON_SECRET`. Lalu deploy ulang.
4. **Jangan** deploy dari laptop (`npm run deploy`): adapter memasukkan isi `.env.local` ke bundle. Deploy selalu lewat `git push` (build di Cloudflare tidak punya `.env.local`).
5. **Cron** sudah ada di `wrangler.jsonc` (01:00 UTC ping database, 01:30 UTC hapus draft service basi), dijalankan `worker.ts`.
6. **Supabase Auth**: matikan *Allow new users to sign up*; isi *Site URL* dengan domain website.
7. Login `/admin`, isi nomor WhatsApp & data footer di **Tampilan Situs**.

Uji di mesin Cloudflare secara lokal: `npx opennextjs-cloudflare build && npx wrangler dev` (hasil build `.open-next/` berisi rahasia dari `.env.local`: jangan dibagikan; sudah di-.gitignore).

## Cara kerja penting

- **Harga** dihitung ulang di server dari view `price_matrix` (harga khusus item → dipakai apa adanya; harga umum → dipotong bila item tanpa lapisan dalam). Angka dari browser tidak dipercaya.
- **Foto** dikompres di browser (WebP 1600 px + thumbnail 600 px; JPEG di Safari lama), diunggah langsung ke Supabase Storage lewat signed URL sekali pakai dari server. Foto service ada di bucket private; admin membukanya lewat tautan sementara 1 jam.
- **Audit**: setiap ubah/hapus dari admin tercatat di `ops.audit_log` (email admin + isi baris lama), bisa dipakai memulihkan data.
- **Spam**: form publik punya honeypot; tiket service baru masuk ke admin setelah foto selesai diunggah.

## Aturan rahasia

- Semua `.env*` diabaikan Git kecuali `.env.example`.
- Aktifkan pre-commit hook sekali dari folder `APP`: `git config core.hooksPath .githooks`. Hook menolak file env dan pola rahasia (password di connection string, JWT, `sb_secret_`, password asli di SQL).
- Nilai rahasia hanya di `.env.local` (lokal) dan Cloudflare → Worker `rakitruang` → Settings → Variables and Secrets.

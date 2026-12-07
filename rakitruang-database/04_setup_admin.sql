-- =====================================================================
-- RAKIT RUANG — Setup akun admin & pengaturan
-- File 04 dari 05
--
-- LANGKAH SEBELUM MENJALANKAN FILE INI:
--   1. Supabase Dashboard → Authentication → Users → "Add user"
--      → "Create new user", isi email & password, centang "Auto Confirm User".
--   2. Ganti 3 nilai bertanda GANTI di bawah, lalu jalankan.
--
-- Bisa dijalankan ulang kapan saja (misalnya untuk menambah admin kedua).
-- =====================================================================

-- 1) Daftarkan user tersebut sebagai admin
insert into admins (user_id, name)
select id, 'GANTI: Nama Admin'
from auth.users
where email = 'GANTI: email-admin@contoh.com'
on conflict (user_id) do update set name = excluded.name;

-- 2) Nomor WhatsApp admin (format 62..., tanpa + dan tanpa spasi)
update app_settings
set value = to_jsonb('GANTI: 628xxxxxxxxxx'::text), updated_at = now()
where key = 'whatsapp_admin';

-- 3) Cek hasil: harus muncul 1 baris berisi email admin
select a.name, u.email, a.created_at
from admins a join auth.users u on u.id = a.user_id;

select key, value from app_settings order by key;

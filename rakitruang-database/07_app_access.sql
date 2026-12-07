-- =====================================================================
-- RAKIT RUANG — Migrasi 07: akses aplikasi web (Next.js di Vercel) + audit
--
-- Jalankan SETELAH 01–05 (dan 06 bila databasenya lama). Aman diulang.
--
-- Isi:
--   7A  role app_writer   → dipakai server Next.js (BUKAN browser), lewat
--                            Transaction pooler port 6543
--   7B  hak akses tabel, view, sequence, fungsi
--   7C  policy RLS khusus app_writer (RLS aktif di semua tabel)
--   7D  ops.audit_log + trigger: setiap UPDATE / DELETE dari panel admin
--       tercatat (baris lama disimpan sebagai JSON → bisa dipulihkan)
--   7E  pengaturan tambahan untuk footer (Instagram, alamat, jam operasional)
--
-- Ganti <PASSWORD_APP> dengan password kuat (mis. `openssl rand -hex 24`,
-- hindari karakter @ : / ?). JANGAN commit password asli ke Git.
-- =====================================================================

SET client_min_messages = warning;

-- ====================================================
-- 7A: role aplikasi (dibuat sekali; untuk ganti password jalankan
--     ALTER ROLE app_writer PASSWORD '...' di SQL Editor)
-- ====================================================
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_writer') THEN
    CREATE ROLE app_writer LOGIN PASSWORD '<PASSWORD_APP>';
  END IF;
END $$;
ALTER ROLE app_writer SET statement_timeout = '15s';
ALTER ROLE app_writer SET search_path = public;

-- ====================================================
-- 7B: hak akses
-- ====================================================
GRANT USAGE ON SCHEMA public TO app_writer;

-- Semua tabel & view di public: baca-tulis (data customer hanya disentuh server)
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO app_writer;
-- Daftar admin hanya dibaca aplikasi (admin ditambah lewat 04_setup_admin.sql)
REVOKE INSERT, UPDATE, DELETE ON public.admins FROM app_writer;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO app_writer;

GRANT EXECUTE ON FUNCTION
  public.get_service_quote(text, text),
  public.set_model_cover(uuid),
  public.get_unit_price(uuid, uuid),
  public.stale_service_drafts(int),
  public.db_usage(),
  public.ping()
TO app_writer;

-- ====================================================
-- 7C: policy RLS untuk app_writer
-- RLS aktif di semua tabel (file 01). Policy "admin all" memakai auth.uid()
-- yang kosong untuk koneksi langsung, jadi app_writer butuh policy sendiri.
-- Otorisasi admin dijaga di aplikasi (cek tabel admins pada setiap request).
-- ====================================================
DO $$
DECLARE t record;
BEGIN
  FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'public'
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS app_writer_all ON public.%I', t.tablename);
    EXECUTE format('CREATE POLICY app_writer_all ON public.%I FOR ALL TO app_writer USING (true) WITH CHECK (true)', t.tablename);
  END LOOP;
END $$;

-- ====================================================
-- 7D: audit log (schema ops, terpisah dari 25 tabel public)
-- ====================================================
CREATE SCHEMA IF NOT EXISTS ops;
REVOKE ALL ON SCHEMA ops FROM public, anon, authenticated;

CREATE TABLE IF NOT EXISTS ops.audit_log (
  id         bigint generated always as identity primary key,
  at         timestamptz not null default now(),
  user_email text,                  -- diisi aplikasi lewat set_config('app.user_email', ...)
  table_name text not null,
  action     text not null,         -- UPDATE / DELETE
  row_id     text,
  old_row    jsonb,
  new_row    jsonb
);
CREATE INDEX IF NOT EXISTS audit_log_at_idx ON ops.audit_log (at desc);
ALTER TABLE ops.audit_log ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION ops.audit_row()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, ops AS $$
DECLARE
  v_old jsonb := to_jsonb(OLD);
  v_new jsonb := CASE WHEN TG_OP = 'UPDATE' THEN to_jsonb(NEW) END;
BEGIN
  -- UPDATE tanpa perubahan isi tidak dicatat
  IF TG_OP = 'UPDATE' AND v_old = v_new THEN RETURN NEW; END IF;
  INSERT INTO ops.audit_log (user_email, table_name, action, row_id, old_row, new_row)
  VALUES (nullif(current_setting('app.user_email', true), ''), TG_TABLE_NAME, TG_OP,
          coalesce(v_old->>'id', v_old->>'slot', v_old->>'key', v_old->>'code'), v_old, v_new);
  RETURN coalesce(NEW, OLD);
END $$;

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'customers','consultations','service_requests','zones','zone_rates',
    'rooms','item_categories','design_models','materials','material_prices',
    'projects','site_media','app_settings','districts'
  ] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_audit ON public.%I', t);
    EXECUTE format('CREATE TRIGGER trg_audit AFTER UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION ops.audit_row()', t);
  END LOOP;
END $$;

-- ====================================================
-- 7E: pengaturan tambahan (footer & kontak). Diubah dari Admin › Tampilan Situs
-- ====================================================
INSERT INTO app_settings (key, value) VALUES
  ('instagram',        '"rakitruang.studio"'),
  ('workshop_address', '""'),
  ('opening_hours',    '""')
ON CONFLICT (key) DO NOTHING;

-- Cek: harus muncul app_writer dengan rolcanlogin = true
SELECT rolname, rolcanlogin FROM pg_roles WHERE rolname = 'app_writer';

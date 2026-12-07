/** Helper membaca FormData dengan aman (dipakai di Server Actions). */

export type ActionState = { error?: string; ok?: string } | undefined;

export function str(fd: FormData, key: string): string | null {
  const v = fd.get(key);
  if (typeof v !== "string") return null;
  const t = v.trim();
  return t === "" ? null : t;
}

/** "Rp 3.300.000" → 3300000. null bila kosong. */
export function money(fd: FormData, key: string): number | null {
  const v = str(fd, key);
  if (v === null) return null;
  const digits = v.replace(/\D/g, "");
  return digits ? Number(digits) : null;
}

export function int(fd: FormData, key: string): number | null {
  const v = str(fd, key);
  if (v === null) return null;
  const n = Number(v);
  return Number.isInteger(n) ? n : null;
}

export function bool(fd: FormData, key: string): boolean {
  const v = fd.get(key);
  return v === "on" || v === "true" || v === "1";
}

export function uuid(fd: FormData, key: string): string | null {
  const v = str(fd, key);
  return v && /^[0-9a-f-]{36}$/i.test(v) ? v : null;
}

export function isUuid(v: unknown): v is string {
  return typeof v === "string" && /^[0-9a-f-]{36}$/i.test(v);
}

/** Ubah error Postgres jadi pesan yang bisa dibaca admin. */
export function dbError(e: unknown): string {
  const err = e as { code?: string; message?: string };
  switch (err?.code) {
    case "23505":
      return "Data yang sama sudah ada (duplikat). Coba nama lain.";
    case "23503":
      return "Data ini masih dipakai data lain, atau pilihannya tidak valid.";
    case "23514":
      return "Isian tidak sesuai aturan (mis. harga tidak boleh minus, format kode pos/HP).";
    case "23502":
      return "Ada isian wajib yang kosong.";
    case "42501":
      return "Akses database ditolak. Cek hak akses user app_writer (migrasi 07).";
    case "P0001":
      // raise exception dari trigger database (mis. model tanpa foto, maks 8 foto)
      return err.message ?? "Ditolak oleh aturan database.";
    default:
      console.error("[db]", e);
      return "Terjadi kesalahan saat menyimpan. Coba lagi.";
  }
}

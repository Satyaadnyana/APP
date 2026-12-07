import "server-only";

/**
 * Membaca environment variable server. Error dilempar saat dipakai
 * (bukan saat build) supaya `next build` tetap bisa jalan tanpa .env.
 */
function required(name: string): string {
  const v = process.env[name];
  if (!v || v.includes("<")) {
    throw new Error(`Environment variable ${name} belum diisi. Lihat .env.example dan README.`);
  }
  return v;
}

export const env = {
  databaseUrl: () => required("DATABASE_URL"),
  // Buang "/rest/v1" atau "/" di ujung: yang dibutuhkan hanya https://<ref>.supabase.co
  supabaseUrl: () =>
    required("NEXT_PUBLIC_SUPABASE_URL").replace(/\/(rest\/v1\/?)?$/, "").replace(/\/+$/, ""),
  supabaseAnonKey: () => required("NEXT_PUBLIC_SUPABASE_ANON_KEY"),
  serviceRoleKey: () => required("SUPABASE_SERVICE_ROLE_KEY"),
  cronSecret: () => required("CRON_SECRET"),
  /** Hanya berlaku di `next dev`. Di production selalu null. */
  devBypassEmail: (): string | null =>
    process.env.NODE_ENV === "development" && process.env.DEV_AUTH_BYPASS_EMAIL
      ? process.env.DEV_AUTH_BYPASS_EMAIL.trim().toLowerCase()
      : null,
};

import "server-only";
import postgres from "postgres";
import { env } from "./env";

/**
 * Satu pool koneksi per instance server (Vercel Function).
 * - prepare:false wajib untuk Supabase Transaction pooler (port 6543).
 * - max_pipeline:1 — Supavisor macet bila query dikirim bertumpuk di satu koneksi.
 */
const globalForDb = globalThis as unknown as { __rrSql?: postgres.Sql };

export function sql(): postgres.Sql {
  if (!globalForDb.__rrSql) {
    globalForDb.__rrSql = postgres(env.databaseUrl(), {
      prepare: false,
      max_pipeline: 1,
      max: 5,
      idle_timeout: 20,
      connect_timeout: 10,
      types: {
        // int8 (COUNT/SUM) & numeric → number. Aman: nilai rupiah < 2^53.
        int8: { to: 20, from: [20], serialize: (x: number) => String(x), parse: (x: string) => Number(x) },
        numeric: { to: 1700, from: [1700], serialize: (x: number) => String(x), parse: (x: string) => Number(x) },
        // date tetap string 'YYYY-MM-DD' supaya tidak bergeser zona waktu
        date: { to: 1082, from: [1082], serialize: (x: string) => x, parse: (x: string) => x },
      },
      transform: { undefined: null },
    });
  }
  return globalForDb.__rrSql;
}

export type Tx = postgres.TransactionSql;

/**
 * Jalankan perubahan data dalam satu transaksi dan catat email admin
 * ke `app.user_email` supaya trigger audit (migrasi 07) tahu pelakunya.
 */
export async function withTx<T>(email: string | null, fn: (tx: Tx) => Promise<T>): Promise<T> {
  return sql().begin(async (tx) => {
    if (email) await tx`select set_config('app.user_email', ${email}, true)`;
    return fn(tx);
  }) as Promise<T>;
}

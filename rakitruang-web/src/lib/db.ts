import "server-only";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import postgres from "postgres";
import { env } from "./env";

/**
 * Koneksi ke Supabase lewat Transaction pooler (port 6543).
 * - prepare:false wajib untuk Transaction pooler.
 * - max_pipeline:1 — Supavisor macet bila query dikirim bertumpuk di satu koneksi.
 *
 * Di Cloudflare Workers koneksi TIDAK boleh dipakai lintas request (socket
 * terikat ke request yang membukanya), jadi dibuat satu klien per request.
 * Di Node (next dev / next start) tetap satu pool bersama.
 */
function connect(max: number): postgres.Sql {
  return postgres(env.databaseUrl(), {
    prepare: false,
    max_pipeline: 1,
    max,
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

const isWorkers = typeof navigator !== "undefined" && navigator.userAgent === "Cloudflare-Workers";
const perRequest = new WeakMap<object, postgres.Sql>();
const globalForDb = globalThis as unknown as { __rrSql?: postgres.Sql };

export function sql(): postgres.Sql {
  if (isWorkers) {
    const { ctx } = getCloudflareContext();
    let db = perRequest.get(ctx);
    if (!db) {
      db = connect(3); // Workers: maks 6 koneksi keluar per request
      perRequest.set(ctx, db);
    }
    return db;
  }
  return (globalForDb.__rrSql ??= connect(5));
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

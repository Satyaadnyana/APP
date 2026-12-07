import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { env } from "./env";
import { sql } from "./db";
import { createSupabaseServer } from "./supabase/server";

export type Admin = { email: string; name: string | null };

/** Admin yang sedang login (atau null). Hanya user di tabel `admins` yang lolos. */
export const getAdmin = cache(async (): Promise<Admin | null> => {
  const bypass = env.devBypassEmail();
  if (bypass) return { email: bypass, name: "Dev" };

  const supabase = await createSupabaseServer();
  const { data, error } = await supabase.auth.getClaims();
  const sub = data?.claims?.sub as string | undefined;
  const email = (data?.claims?.email as string | undefined)?.toLowerCase();
  if (error || !sub || !email) return null;
  const rows = await sql()<{ name: string | null }[]>`select name from admins where user_id = ${sub}`;
  if (!rows.length) return null;
  return { email, name: rows[0].name };
});

/**
 * Wajib dipanggil di setiap halaman admin dan Server Action admin.
 * proxy.ts hanya pengecekan awal; ini pengaman utamanya.
 */
export async function requireAdmin(): Promise<Admin> {
  const a = await getAdmin();
  if (!a) redirect("/admin/login");
  return a;
}

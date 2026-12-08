"use server";

import { redirect } from "next/navigation";
import { sql } from "../db";
import { env } from "../env";
import { createSupabaseServer } from "../supabase/server";
import { str, type ActionState } from "../form";

export async function login(_: ActionState, fd: FormData): Promise<ActionState> {
  const email = str(fd, "email")?.toLowerCase();
  const password = str(fd, "password");
  if (!email || !password) return { error: "Email dan kata sandi wajib diisi." };

  const supabase = await createSupabaseServer();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    // Pesan asli hanya di log server (Terminal / Cloudflare Logs)
    console.error("[login]", error.status, error.code ?? "", error.message);
    if (error.code === "email_not_confirmed") return { error: "Email belum dikonfirmasi. Di Supabase → Users, konfirmasi akun ini dulu." };
    return { error: "Email atau kata sandi salah." };
  }
  const rows = await sql()`select 1 from admins where user_id = ${data.user.id}`;
  if (!rows.length) {
    await supabase.auth.signOut();
    return { error: "Akun ini belum terdaftar sebagai admin (jalankan 04_setup_admin.sql)." };
  }
  redirect("/admin");
}

export async function logout() {
  if (env.devBypassEmail()) redirect("/admin/login");
  const supabase = await createSupabaseServer();
  await supabase.auth.signOut();
  redirect("/admin/login");
}

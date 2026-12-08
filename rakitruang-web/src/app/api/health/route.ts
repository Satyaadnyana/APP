import { sql } from "@/lib/db";

export const dynamic = "force-dynamic";

/** Keep-alive Supabase Free Plan (dipanggil cron harian di worker.ts). */
export async function GET(req: Request) {
  // SEMENTARA (diagnosa migrasi Cloudflare): hanya melaporkan ada/tidaknya variabel, tanpa isinya.
  const diag = new URL(req.url).searchParams.has("diag");
  const has = (k: string) => !!process.env[k];
  try {
    const [r] = await sql()<{ ping: string }[]>`select ping() as ping`;
    return Response.json({ ok: r.ping === "ok", at: new Date().toISOString() });
  } catch (e) {
    console.error("[health]", e);
    if (!diag) return Response.json({ ok: false }, { status: 500 });
    const msg = String((e as Error)?.message ?? e).replace(/postgres(ql)?:\/\/\S+/g, "<url>").slice(0, 300);
    return Response.json({
      ok: false,
      env: ["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_ANON_KEY", "SUPABASE_SERVICE_ROLE_KEY", "DATABASE_URL", "CRON_SECRET"]
        .map((k) => `${k}:${has(k) ? "ada" : "TIDAK"}`),
      error: msg,
    }, { status: 500 });
  }
}

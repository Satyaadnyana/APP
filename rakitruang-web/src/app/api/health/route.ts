import { sql } from "@/lib/db";

export const dynamic = "force-dynamic";

/** Keep-alive Supabase Free Plan (dipanggil cron harian di worker.ts). */
export async function GET() {
  try {
    const [r] = await sql()<{ ping: string }[]>`select ping() as ping`;
    return Response.json({ ok: r.ping === "ok", at: new Date().toISOString() });
  } catch (e) {
    console.error("[health]", e);
    return Response.json({ ok: false }, { status: 500 });
  }
}

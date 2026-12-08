import { sql } from "@/lib/db";
import { env } from "@/lib/env";
import { removeFiles } from "@/lib/storage";
import { storageAdmin } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/**
 * Hapus draft service yang ditinggal customer > 24 jam: file di Storage dulu,
 * lalu barisnya. Hanya bisa dipanggil cron di worker.ts (Authorization: Bearer CRON_SECRET).
 */
export async function GET(req: Request) {
  if (req.headers.get("authorization") !== `Bearer ${env.cronSecret()}`) {
    return Response.json({ ok: false }, { status: 401 });
  }
  const db = sql();
  const drafts = await db<{ request_id: string; code: string; photo_paths: string[] }[]>`
    select * from stale_service_drafts(24)`;
  let files = 0;
  for (const d of drafts) {
    // Termasuk file yang sempat terunggah tapi belum tercatat di tabel foto
    const { data } = await storageAdmin().from("service").list(d.request_id, { limit: 100 });
    const paths = [...new Set([...d.photo_paths, ...(data ?? []).map((f) => `${d.request_id}/${f.name}`)])];
    await removeFiles("service", paths);
    files += paths.length;
  }
  if (drafts.length) {
    const ids = drafts.map((d) => d.request_id);
    await db`delete from service_requests where id in ${db(ids)} and status = 'draft'`;
  }
  return Response.json({ ok: true, removed: drafts.length, files });
}

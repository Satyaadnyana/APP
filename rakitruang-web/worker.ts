/**
 * Pintu masuk Worker: website (dari build OpenNext) + jadwal cron.
 * - Semua alamat selain rakitruangstudio.com (mis. www.) dialihkan permanen (301).
 * - Cron memanggil route internal dengan Bearer CRON_SECRET.
 */
// @ts-expect-error: file ini dibuat oleh `opennextjs-cloudflare build`
import { default as handler } from "./.open-next/worker.js";

const CANONICAL_HOST = "rakitruangstudio.com";

type Env = { CRON_SECRET?: string };
type Ctx = { waitUntil(p: Promise<unknown>): void };

export default {
  fetch(request: Request, env: Env, ctx: Ctx) {
    const url = new URL(request.url);
    if (url.hostname !== CANONICAL_HOST && url.hostname !== "localhost" && url.hostname !== "127.0.0.1") {
      url.protocol = "https:";
      url.hostname = CANONICAL_HOST;
      url.port = "";
      return Response.redirect(url.toString(), 301);
    }
    return handler.fetch(request, env, ctx);
  },

  async scheduled(controller: { cron: string }, env: Env, ctx: Ctx) {
    const path = controller.cron === "30 1 * * *" ? "/api/cron/cleanup" : "/api/health";
    const req = new Request(`https://${CANONICAL_HOST}${path}`, {
      headers: { authorization: `Bearer ${env.CRON_SECRET ?? ""}` },
    });
    ctx.waitUntil(
      handler.fetch(req, env, ctx).then(async (res: Response) => {
        console.log(`[cron] ${path} → ${res.status} ${await res.text()}`);
      }),
    );
  },
};

/**
 * Pintu masuk Worker: website (dari build OpenNext) + jadwal cron.
 * Cron memanggil route yang sama seperti dulu di Vercel, dengan Bearer CRON_SECRET.
 */
// @ts-expect-error: file ini dibuat oleh `opennextjs-cloudflare build`
import { default as handler } from "./.open-next/worker.js";

type Env = { CRON_SECRET?: string };

export default {
  fetch: handler.fetch,

  async scheduled(controller: { cron: string }, env: Env, ctx: { waitUntil(p: Promise<unknown>): void }) {
    const path = controller.cron === "30 1 * * *" ? "/api/cron/cleanup" : "/api/health";
    const req = new Request(`https://rakitruang.internal${path}`, {
      headers: { authorization: `Bearer ${env.CRON_SECRET ?? ""}` },
    });
    ctx.waitUntil(
      handler.fetch(req, env, ctx).then(async (res: Response) => {
        console.log(`[cron] ${path} → ${res.status} ${await res.text()}`);
      }),
    );
  },
};

"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "../auth";
import { withTx, sql } from "../db";
import { isUuid } from "../form";
import type { UploadSlot, Uploaded } from "../image";
import { PORTFOLIO_MAX_PAGES } from "../portfolio";
import { makeSlots, removeFiles, under, type Bucket } from "../storage";

export type UploadKind = "model" | "room" | "item" | "material" | "material_sample" | "project" | "portfolio_pdf" | "site";

const PLACE: Record<UploadKind, { bucket: Bucket; prefix: string }> = {
  model: { bucket: "catalog", prefix: "models" },
  room: { bucket: "catalog", prefix: "rooms" },
  item: { bucket: "catalog", prefix: "items" },
  material: { bucket: "catalog", prefix: "materials" },
  material_sample: { bucket: "catalog", prefix: "materials" },
  project: { bucket: "portfolio", prefix: "projects" },
  portfolio_pdf: { bucket: "portfolio", prefix: "pdf" },
  site: { bucket: "catalog", prefix: "site" },
};
const MAX: Partial<Record<UploadKind, number>> = { model: 12, project: 20, portfolio_pdf: PORTFOLIO_MAX_PAGES };

async function validOwner(kind: UploadKind, owner: string): Promise<boolean> {
  if (kind === "site") {
    if (!/^[a-z0-9_]+$/.test(owner)) return false;
    return (await sql()`select 1 from site_media where slot = ${owner}`).length > 0;
  }
  return isUuid(owner);
}

export async function adminUploadSlots(kind: UploadKind, owner: string, count: number, ext: "webp" | "jpg"):
  Promise<{ ok: true; slots: UploadSlot[] } | { ok: false; error: string }> {
  await requireAdmin();
  const p = PLACE[kind];
  if (!p || !(await validOwner(kind, owner))) return { ok: false, error: "Tujuan upload tidak valid." };
  const n = Math.max(1, Math.min(Math.floor(count), MAX[kind] ?? 1));
  try {
    return { ok: true, slots: await makeSlots(p.bucket, `${p.prefix}/${owner}`, n, ext === "jpg" ? "jpg" : "webp") };
  } catch (e) {
    console.error("[adminUploadSlots]", e);
    return { ok: false, error: "Gagal menyiapkan upload. Cek SUPABASE_SERVICE_ROLE_KEY." };
  }
}

/**
 * Catat foto yang sudah terunggah. Kartu kecil (ruangan, item, material) cukup
 * memakai thumbnail 600 px; foto penuhnya dihapus supaya hemat kuota.
 */
export async function adminAttach(kind: UploadKind, owner: string, files: Uploaded[]):
  Promise<{ ok: true } | { ok: false; error: string }> {
  const admin = await requireAdmin();
  const p = PLACE[kind];
  if (!p || !(await validOwner(kind, owner))) return { ok: false, error: "Tujuan upload tidak valid." };
  const prefix = `${p.prefix}/${owner}`;
  const list = (files ?? []).filter((f) => under(prefix, f.path) && under(prefix, f.thumb));
  if (!list.length) return { ok: false, error: "Tidak ada foto yang terunggah." };
  const first = list[0];
  let oldFiles: string[] = [];
  let extra: string[] = []; // file yang tidak dipakai

  try {
    await withTx(admin.email, async (tx) => {
      switch (kind) {
        case "model": {
          const [{ n, covers }] = await tx<{ n: number; covers: number }[]>`
            select coalesce(max(sort_order) + 1, 0)::int as n, count(*) filter (where is_cover)::int as covers
            from design_model_images where model_id = ${owner}`;
          let i = n;
          for (const f of list) {
            await tx`insert into design_model_images (model_id, storage_path, thumb_path, sort_order, is_cover)
                     values (${owner}, ${f.path}, ${f.thumb}, ${i}, ${covers === 0 && i === n})`;
            i++;
          }
          break;
        }
        case "project": {
          const [{ n }] = await tx<{ n: number }[]>`
            select coalesce(max(sort_order) + 1, 0)::int as n from project_images where project_id = ${owner}`;
          let i = n;
          for (const f of list) {
            await tx`insert into project_images (project_id, storage_path, thumb_path, sort_order)
                     values (${owner}, ${f.path}, ${f.thumb}, ${i++})`;
          }
          await tx`update projects set cover_path = ${first.thumb} where id = ${owner} and cover_path is null`;
          break;
        }
        case "portfolio_pdf": {
          // PDF baru menggantikan seluruh halaman lama.
          const old = await tx<{ storage_path: string; thumb_path: string | null }[]>`
            delete from project_images where project_id = ${owner} returning storage_path, thumb_path`;
          oldFiles = old.flatMap((x) => [x.storage_path, x.thumb_path ?? ""]);
          let i = 0;
          for (const f of list) {
            await tx`insert into project_images (project_id, storage_path, thumb_path, alt, sort_order)
                     values (${owner}, ${f.path}, ${f.thumb}, ${`Halaman ${i + 1}`}, ${i})`;
            i++;
          }
          await tx`update projects set cover_path = ${first.thumb}, completed_at = current_date, is_published = true where id = ${owner}`;
          break;
        }
        case "room": {
          const [r] = await tx<{ cover_path: string | null }[]>`select cover_path from rooms where id = ${owner} for update`;
          oldFiles = [r?.cover_path ?? ""];
          await tx`update rooms set cover_path = ${first.thumb} where id = ${owner}`;
          extra = [first.path];
          break;
        }
        case "item": {
          const [r] = await tx<{ cover_path: string | null }[]>`select cover_path from item_categories where id = ${owner} for update`;
          oldFiles = [r?.cover_path ?? ""];
          await tx`update item_categories set cover_path = ${first.thumb} where id = ${owner}`;
          extra = [first.path];
          break;
        }
        case "material":
        case "material_sample": {
          const [r] = await tx<{ image_path: string | null; sample_image_path: string | null }[]>`
            select image_path, sample_image_path from materials where id = ${owner} for update`;
          if (kind === "material") {
            oldFiles = [r?.image_path ?? ""];
            await tx`update materials set image_path = ${first.thumb} where id = ${owner}`;
          } else {
            oldFiles = [r?.sample_image_path ?? ""];
            await tx`update materials set sample_image_path = ${first.thumb} where id = ${owner}`;
          }
          extra = [first.path];
          break;
        }
        case "site": {
          const [r] = await tx<{ storage_path: string | null }[]>`select storage_path from site_media where slot = ${owner} for update`;
          oldFiles = [r?.storage_path ?? ""];
          await tx`update site_media set storage_path = ${first.path}, updated_at = now() where slot = ${owner}`;
          extra = [first.thumb];
          break;
        }
      }
    });
  } catch (e) {
    console.error("[adminAttach]", e);
    await removeFiles(p.bucket, list.flatMap((f) => [f.path, f.thumb]));
    return { ok: false, error: "Gagal menyimpan foto. Coba lagi." };
  }
  // Foto lama (diganti) & sisa file yang tidak dipakai
  await removeFiles(p.bucket, [...oldFiles, ...extra, ...list.slice(1).filter(() => kind !== "model" && kind !== "project" && kind !== "portfolio_pdf").flatMap((f) => [f.path, f.thumb])]);
  revalidatePath("/", "layout");
  return { ok: true };
}

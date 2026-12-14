"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "../auth";
import { withTx, type Tx } from "../db";
import { bool, dbError, int, isUuid, money, str, uuid, type ActionState } from "../form";
import { normPhone, phoneOk, slugify } from "../format";
import { PORTFOLIO_SLUG } from "../portfolio";
import { normStyle } from "../styles";
import { removeFiles } from "../storage";

/** Semua halaman membaca DB langsung; ini menyegarkan cache router. */
const refresh = () => revalidatePath("/", "layout");

async function run(fn: (tx: Tx) => Promise<void>, ok: string): Promise<ActionState> {
  const admin = await requireAdmin();
  try {
    await withTx(admin.email, fn);
  } catch (e) {
    return { error: dbError(e) };
  }
  refresh();
  return { ok };
}

async function uniqueSlug(tx: Tx, table: "design_models" | "rooms" | "item_categories" | "materials" | "projects", base: string, exceptId?: string) {
  const s = slugify(base);
  for (let i = 0; i < 50; i++) {
    const cand = i === 0 ? s : `${s}-${i + 1}`;
    const rows = await tx`select 1 from ${tx(table)} where slug = ${cand} and (${exceptId ?? null}::uuid is null or id <> ${exceptId ?? null}::uuid)`;
    if (!rows.length) return cand;
  }
  return `${s}-${Date.now()}`;
}

const sortNext = (tx: Tx, table: string) =>
  tx<{ n: number }[]>`select coalesce(max(sort_order) + 1, 1)::int as n from ${tx(table)}`.then((r) => r[0].n);

// =====================================================================
// MODEL & FOTO
// =====================================================================
export async function createModel(): Promise<void> {
  const admin = await requireAdmin();
  const id = await withTx(admin.email, async (tx) => {
    const slug = await uniqueSlug(tx, "design_models", "model-baru");
    const n = await sortNext(tx, "design_models");
    const [m] = await tx<{ id: string }[]>`
      insert into design_models (slug, name, sort_order, is_active) values (${slug}, 'Model baru', ${n}, false) returning id`;
    return m.id;
  });
  refresh();
  redirect(`/admin/model?id=${id}`);
}

export async function saveModel(_: ActionState, fd: FormData): Promise<ActionState> {
  const id = uuid(fd, "id");
  const name = str(fd, "name");
  if (!id || !name) return { error: "Nama model wajib diisi." };
  const roomId = uuid(fd, "room_id");
  const items = fd.getAll("items").filter(isUuid);
  return run(async (tx) => {
    const slug = await uniqueSlug(tx, "design_models", name, id);
    const used = (await tx<{ style: string }[]>`select distinct style from design_models where style is not null and id <> ${id}`).map((x) => x.style);
    const style = normStyle(str(fd, "style"), used);
    await tx`update design_models set name = ${name.replace(/\s+/g, " ")}, slug = ${slug}, room_id = ${roomId}, style = ${style},
             description = ${str(fd, "description")}, sort_order = ${int(fd, "sort_order") ?? 0} where id = ${id}`;
    await tx`delete from design_model_items where model_id = ${id} and not (item_category_id = any(${items}::uuid[]))`;
    let i = 0;
    for (const it of items) {
      await tx`insert into design_model_items (model_id, item_category_id, sort_order) values (${id}, ${it}, ${i++})
               on conflict (model_id, item_category_id) do update set sort_order = excluded.sort_order`;
    }
    // Terakhir: aktifkan (trigger menolak bila belum ada foto)
    await tx`update design_models set is_active = ${bool(fd, "is_active")} where id = ${id}`;
  }, "Model tersimpan.");
}

export async function deleteModel(_: ActionState, fd: FormData): Promise<ActionState> {
  const id = uuid(fd, "id");
  if (!id) return { error: "Model tidak valid." };
  const admin = await requireAdmin();
  let files: string[] = [];
  try {
    await withTx(admin.email, async (tx) => {
      const imgs = await tx<{ storage_path: string; thumb_path: string | null }[]>`
        select storage_path, thumb_path from design_model_images where model_id = ${id}`;
      files = imgs.flatMap((x) => [x.storage_path, x.thumb_path ?? ""]);
      await tx`delete from design_models where id = ${id}`;
    });
  } catch (e) {
    return { error: dbError(e) };
  }
  await removeFiles("catalog", files);
  refresh();
  redirect("/admin/model");
}

export async function saveModelPhoto(_: ActionState, fd: FormData): Promise<ActionState> {
  const id = uuid(fd, "id");
  if (!id) return { error: "Foto tidak valid." };
  return run(async (tx) => {
    await tx`update design_model_images set alt = ${str(fd, "alt")}, item_category_id = ${uuid(fd, "item_category_id")} where id = ${id}`;
  }, "Tersimpan.");
}

export async function setModelCover(_: ActionState, fd: FormData): Promise<ActionState> {
  const id = uuid(fd, "id");
  if (!id) return { error: "Foto tidak valid." };
  return run(async (tx) => { await tx`select set_model_cover(${id})`; }, "Cover diganti.");
}

export async function moveModelPhoto(_: ActionState, fd: FormData): Promise<ActionState> {
  const id = uuid(fd, "id");
  const dir = str(fd, "dir") === "left" ? -1 : 1;
  if (!id) return { error: "Foto tidak valid." };
  return run(async (tx) => {
    const [me] = await tx<{ model_id: string }[]>`select model_id from design_model_images where id = ${id}`;
    if (!me) return;
    const list = await tx<{ id: string }[]>`select id from design_model_images where model_id = ${me.model_id} order by sort_order, id`;
    const i = list.findIndex((x) => x.id === id);
    const j = i + dir;
    if (j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
    let k = 0;
    for (const x of list) await tx`update design_model_images set sort_order = ${k++} where id = ${x.id}`;
  }, "Urutan diubah.");
}

export async function deleteModelPhoto(_: ActionState, fd: FormData): Promise<ActionState> {
  const id = uuid(fd, "id");
  if (!id) return { error: "Foto tidak valid." };
  const admin = await requireAdmin();
  let files: string[] = [];
  try {
    await withTx(admin.email, async (tx) => {
      const [img] = await tx<{ model_id: string; storage_path: string; thumb_path: string | null; is_cover: boolean }[]>`
        delete from design_model_images where id = ${id} returning model_id, storage_path, thumb_path, is_cover`;
      if (!img) return;
      files = [img.storage_path, img.thumb_path ?? ""];
      const rest = await tx<{ id: string }[]>`select id from design_model_images where model_id = ${img.model_id} order by sort_order limit 1`;
      if (!rest.length) {
        // Model tanpa foto tidak boleh tampil
        await tx`update design_models set is_active = false where id = ${img.model_id}`;
      } else if (img.is_cover) {
        await tx`update design_model_images set is_cover = true where id = ${rest[0].id}`;
      }
    });
  } catch (e) {
    return { error: dbError(e) };
  }
  await removeFiles("catalog", files);
  refresh();
  return { ok: "Foto dihapus." };
}

// =====================================================================
// RUANGAN & ITEM
// =====================================================================
export async function createRoom(): Promise<void> {
  const admin = await requireAdmin();
  await withTx(admin.email, async (tx) => {
    const slug = await uniqueSlug(tx, "rooms", "ruangan-baru");
    await tx`insert into rooms (slug, name, sort_order, is_active) values (${slug}, 'Ruangan baru', ${await sortNext(tx, "rooms")}, false)`;
  });
  refresh();
}

export async function saveRoom(_: ActionState, fd: FormData): Promise<ActionState> {
  const id = uuid(fd, "id");
  const name = str(fd, "name");
  if (!id || !name) return { error: "Nama ruangan wajib diisi." };
  const items = fd.getAll("items").filter(isUuid);
  return run(async (tx) => {
    const slug = await uniqueSlug(tx, "rooms", name, id);
    await tx`update rooms set name = ${name}, slug = ${slug}, is_active = ${bool(fd, "is_active")},
             sort_order = ${int(fd, "sort_order") ?? 0}, cover_alt = ${str(fd, "cover_alt")} where id = ${id}`;
    await tx`delete from room_item_categories where room_id = ${id} and not (item_category_id = any(${items}::uuid[]))`;
    let i = 1;
    for (const it of items) {
      await tx`insert into room_item_categories (room_id, item_category_id, sort_order) values (${id}, ${it}, ${i++})
               on conflict (room_id, item_category_id) do update set sort_order = excluded.sort_order`;
    }
  }, "Ruangan tersimpan.");
}

export async function deleteRoom(_: ActionState, fd: FormData): Promise<ActionState> {
  const id = uuid(fd, "id");
  if (!id) return { error: "Ruangan tidak valid." };
  const admin = await requireAdmin();
  let cover: string | null = null;
  try {
    await withTx(admin.email, async (tx) => {
      const [r] = await tx<{ cover_path: string | null }[]>`delete from rooms where id = ${id} returning cover_path`;
      cover = r?.cover_path ?? null;
    });
  } catch (e) {
    return { error: dbError(e) };
  }
  await removeFiles("catalog", [cover]);
  refresh();
  return { ok: "Ruangan dihapus." };
}

export async function createItem(): Promise<void> {
  const admin = await requireAdmin();
  await withTx(admin.email, async (tx) => {
    const slug = await uniqueSlug(tx, "item_categories", "item-baru");
    await tx`insert into item_categories (slug, name, pricing_method, default_length_cm, default_width_cm, default_height_cm, has_inner_lining, sort_order, is_active)
             values (${slug}, 'Item baru', 'per_meter_lari', 100, 60, 80, true, ${await sortNext(tx, "item_categories")}, false)`;
  });
  refresh();
}

export async function saveItem(_: ActionState, fd: FormData): Promise<ActionState> {
  const id = uuid(fd, "id");
  const name = str(fd, "name");
  if (!id || !name) return { error: "Nama item wajib diisi." };
  const method = str(fd, "pricing_method");
  if (!["per_meter_lari", "per_meter_persegi", "per_unit"].includes(method ?? "")) return { error: "Cara hitung tidak valid." };
  const dim = (k: string) => { const v = int(fd, k); return v !== null && v >= 0 && v <= 5000 ? v : null; };
  return run(async (tx) => {
    const slug = await uniqueSlug(tx, "item_categories", name, id);
    await tx`update item_categories set name = ${name}, slug = ${slug}, pricing_method = ${method}::pricing_method,
             default_length_cm = ${dim("p")}, default_width_cm = ${dim("l")}, default_height_cm = ${dim("t")},
             has_inner_lining = ${str(fd, "lining") !== "none"}, is_active = ${bool(fd, "is_active")},
             description = ${str(fd, "description")}, sort_order = ${int(fd, "sort_order") ?? 0} where id = ${id}`;
  }, "Item tersimpan.");
}

export async function deleteItem(_: ActionState, fd: FormData): Promise<ActionState> {
  const id = uuid(fd, "id");
  if (!id) return { error: "Item tidak valid." };
  const admin = await requireAdmin();
  let cover: string | null = null;
  try {
    await withTx(admin.email, async (tx) => {
      const [r] = await tx<{ cover_path: string | null }[]>`delete from item_categories where id = ${id} returning cover_path`;
      cover = r?.cover_path ?? null;
    });
  } catch (e) {
    const err = e as { code?: string };
    if (err.code === "23503") return { error: "Item masih dipakai di model desain. Lepas dulu dari model, atau cukup sembunyikan (nonaktifkan)." };
    return { error: dbError(e) };
  }
  await removeFiles("catalog", [cover]);
  refresh();
  return { ok: "Item dihapus." };
}

// =====================================================================
// MATERIAL & HARGA
// Harga disimpan bertanggal (effective_from = hari ini). Riwayat tetap ada;
// website membaca harga terbaru lewat view price_matrix.
// =====================================================================
export async function createMaterial(): Promise<void> {
  const admin = await requireAdmin();
  await withTx(admin.email, async (tx) => {
    const slug = await uniqueSlug(tx, "materials", "material-baru");
    await tx`insert into materials (slug, name, sort_order, is_active) values (${slug}, 'Material baru', ${await sortNext(tx, "materials")}, false)`;
  });
  refresh();
}

async function setPrice(tx: Tx, materialId: string, itemId: string | null, price: number | null, disc: number) {
  if (price === null) {
    await tx`update material_prices set is_active = false
             where material_id = ${materialId} and item_category_id is not distinct from ${itemId}::uuid and is_active`;
    return;
  }
  // Harga yang sama dengan harga aktif → tidak perlu baris baru
  const [cur] = await tx<{ price_per_unit: number; no_lining_discount: number }[]>`
    select price_per_unit, no_lining_discount from current_material_prices
    where material_id = ${materialId} and item_category_id is not distinct from ${itemId}::uuid`;
  if (cur && cur.price_per_unit === price && cur.no_lining_discount === disc) return;
  await tx`insert into material_prices (material_id, item_category_id, price_per_unit, no_lining_discount, effective_from, is_active)
           values (${materialId}, ${itemId}, ${price}, ${disc}, current_date, true)
           on conflict (material_id, item_category_id, effective_from)
           do update set price_per_unit = excluded.price_per_unit, no_lining_discount = excluded.no_lining_discount, is_active = true`;
}

export async function saveMaterial(_: ActionState, fd: FormData): Promise<ActionState> {
  const id = uuid(fd, "id");
  const name = str(fd, "name");
  if (!id || !name) return { error: "Nama material wajib diisi." };
  const price = money(fd, "price");
  const disc = money(fd, "disc") ?? 0;
  if (price !== null && disc > price) return { error: "Potongan tidak boleh lebih besar dari harga." };
  return run(async (tx) => {
    const slug = await uniqueSlug(tx, "materials", name, id);
    await tx`update materials set name = ${name}, slug = ${slug}, is_active = ${bool(fd, "is_active")},
             description = ${str(fd, "description")}, fit_for = ${str(fd, "fit_for")}, sort_order = ${int(fd, "sort_order") ?? 0}
             where id = ${id}`;
    await setPrice(tx, id, null, price, disc);
  }, "Material & harga tersimpan.");
}

export async function saveSpecialPrice(_: ActionState, fd: FormData): Promise<ActionState> {
  const id = uuid(fd, "material_id");
  const item = uuid(fd, "item_id");
  const price = money(fd, "price");
  if (!id || !item) return { error: "Pilih item." };
  if (price === null) return { error: "Isi harga khusus." };
  const old = uuid(fd, "old_item_id");
  return run(async (tx) => {
    if (old && old !== item) await setPrice(tx, id, old, null, 0);
    await setPrice(tx, id, item, price, 0);
  }, "Harga khusus tersimpan.");
}

export async function deleteSpecialPrice(_: ActionState, fd: FormData): Promise<ActionState> {
  const id = uuid(fd, "material_id");
  const item = uuid(fd, "item_id");
  if (!id || !item) return { error: "Data tidak valid." };
  return run(async (tx) => { await setPrice(tx, id, item, null, 0); }, "Harga khusus dihapus.");
}

export async function deleteMaterial(_: ActionState, fd: FormData): Promise<ActionState> {
  const id = uuid(fd, "id");
  if (!id) return { error: "Material tidak valid." };
  const admin = await requireAdmin();
  let files: (string | null)[] = [];
  try {
    await withTx(admin.email, async (tx) => {
      const [r] = await tx<{ image_path: string | null; sample_image_path: string | null }[]>`
        delete from materials where id = ${id} returning image_path, sample_image_path`;
      files = [r?.image_path ?? null, r?.sample_image_path ?? null];
    });
  } catch (e) {
    return { error: dbError(e) };
  }
  await removeFiles("catalog", files);
  refresh();
  return { ok: "Material dihapus." };
}

export async function clearMaterialPhoto(_: ActionState, fd: FormData): Promise<ActionState> {
  const id = uuid(fd, "id");
  const which = str(fd, "which") === "sample" ? "sample_image_path" : "image_path";
  if (!id) return { error: "Material tidak valid." };
  const admin = await requireAdmin();
  let file: string | null = null;
  try {
    await withTx(admin.email, async (tx) => {
      const [r] = await tx<{ p: string | null }[]>`select ${tx(which)} as p from materials where id = ${id}`;
      file = r?.p ?? null;
      await tx`update materials set ${tx(which)} = null where id = ${id}`;
    });
  } catch (e) {
    return { error: dbError(e) };
  }
  await removeFiles("catalog", [file]);
  refresh();
  return { ok: "Foto dihapus." };
}

// =====================================================================
// PORTOFOLIO
// =====================================================================
/** Id baris portofolio PDF; dibuat otomatis saat upload pertama. */
export async function ensurePortfolioDoc(): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const admin = await requireAdmin();
  try {
    const id = await withTx(admin.email, async (tx) => {
      const [p] = await tx<{ id: string }[]>`
        insert into projects (slug, title, sort_order, is_published) values (${PORTFOLIO_SLUG}, 'Portfolio Rakit Ruang Studio', -1, true)
        on conflict (slug) do update set slug = excluded.slug returning id`;
      return p.id;
    });
    return { ok: true, id };
  } catch (e) {
    return { ok: false, error: dbError(e) };
  }
}

export async function renamePortfolio(_: ActionState, fd: FormData): Promise<ActionState> {
  const title = str(fd, "title");
  if (!title) return { error: "Judul wajib diisi." };
  return run(async (tx) => {
    await tx`update projects set title = ${title} where slug = ${PORTFOLIO_SLUG}`;
  }, "Judul tersimpan.");
}

export async function createProject(): Promise<void> {
  const admin = await requireAdmin();
  const id = await withTx(admin.email, async (tx) => {
    const slug = await uniqueSlug(tx, "projects", "proyek-baru");
    const [p] = await tx<{ id: string }[]>`
      insert into projects (slug, title, sort_order, is_published) values (${slug}, 'Proyek baru', ${await sortNext(tx, "projects")}, false) returning id`;
    return p.id;
  });
  refresh();
  redirect(`/admin/portofolio?id=${id}`);
}

export async function saveProject(_: ActionState, fd: FormData): Promise<ActionState> {
  const id = uuid(fd, "id");
  const title = str(fd, "title");
  if (!id || !title) return { error: "Judul proyek wajib diisi." };
  const completed = str(fd, "completed_at");
  return run(async (tx) => {
    const slug = await uniqueSlug(tx, "projects", title, id);
    await tx`update projects set title = ${title}, slug = ${slug}, location = ${str(fd, "location")}, room_id = ${uuid(fd, "room_id")},
             description = ${str(fd, "description")}, is_published = ${bool(fd, "is_published")},
             completed_at = ${completed && /^\d{4}-\d{2}-\d{2}$/.test(completed) ? completed : null},
             sort_order = ${int(fd, "sort_order") ?? 0} where id = ${id}`;
  }, "Proyek tersimpan.");
}

export async function setProjectCover(_: ActionState, fd: FormData): Promise<ActionState> {
  const id = uuid(fd, "image_id");
  if (!id) return { error: "Foto tidak valid." };
  return run(async (tx) => {
    await tx`update projects p set cover_path = coalesce(i.thumb_path, i.storage_path)
             from project_images i where i.id = ${id} and p.id = i.project_id`;
  }, "Cover diganti.");
}

export async function deleteProjectPhoto(_: ActionState, fd: FormData): Promise<ActionState> {
  const id = uuid(fd, "image_id");
  if (!id) return { error: "Foto tidak valid." };
  const admin = await requireAdmin();
  let files: string[] = [];
  try {
    await withTx(admin.email, async (tx) => {
      const [img] = await tx<{ project_id: string; storage_path: string; thumb_path: string | null }[]>`
        delete from project_images where id = ${id} returning project_id, storage_path, thumb_path`;
      if (!img) return;
      files = [img.storage_path, img.thumb_path ?? ""];
      await tx`update projects set cover_path = (
                 select coalesce(thumb_path, storage_path) from project_images where project_id = ${img.project_id} order by sort_order limit 1)
               where id = ${img.project_id} and cover_path in (${img.storage_path}, ${img.thumb_path ?? ""})`;
    });
  } catch (e) {
    return { error: dbError(e) };
  }
  await removeFiles("portfolio", files);
  refresh();
  return { ok: "Foto dihapus." };
}

export async function deleteProject(_: ActionState, fd: FormData): Promise<ActionState> {
  const id = uuid(fd, "id");
  if (!id) return { error: "Proyek tidak valid." };
  const admin = await requireAdmin();
  let files: string[] = [];
  try {
    await withTx(admin.email, async (tx) => {
      const imgs = await tx<{ storage_path: string; thumb_path: string | null }[]>`
        select storage_path, thumb_path from project_images where project_id = ${id}`;
      files = imgs.flatMap((x) => [x.storage_path, x.thumb_path ?? ""]);
      await tx`delete from projects where id = ${id}`;
    });
  } catch (e) {
    return { error: dbError(e) };
  }
  await removeFiles("portfolio", files);
  refresh();
  redirect("/admin/portofolio");
}

// =====================================================================
// TAMPILAN SITUS & PENGATURAN
// =====================================================================
export async function saveSlotAlt(_: ActionState, fd: FormData): Promise<ActionState> {
  const slot = str(fd, "slot");
  if (!slot) return { error: "Slot tidak valid." };
  return run(async (tx) => {
    await tx`update site_media set alt = ${str(fd, "alt")}, updated_at = now() where slot = ${slot}`;
  }, "Tersimpan.");
}

export async function resetSlot(_: ActionState, fd: FormData): Promise<ActionState> {
  const slot = str(fd, "slot");
  if (!slot) return { error: "Slot tidak valid." };
  const admin = await requireAdmin();
  let file: string | null = null;
  try {
    await withTx(admin.email, async (tx) => {
      const [r] = await tx<{ storage_path: string | null }[]>`select storage_path from site_media where slot = ${slot}`;
      file = r?.storage_path ?? null;
      await tx`update site_media set storage_path = null, updated_at = now() where slot = ${slot}`;
    });
  } catch (e) {
    return { error: dbError(e) };
  }
  await removeFiles("catalog", [file]);
  refresh();
  return { ok: "Foto dikosongkan." };
}

export async function saveSettings(_: ActionState, fd: FormData): Promise<ActionState> {
  const wa = normPhone(str(fd, "whatsapp_admin") ?? "");
  if (wa && !phoneOk(wa)) return { error: "Nomor WhatsApp admin belum valid (format 62…)." };
  const values: Record<string, string | number> = {
    whatsapp_admin: wa,
    instagram: (str(fd, "instagram") ?? "").replace(/^@/, ""),
    workshop_address: str(fd, "workshop_address") ?? "",
    opening_hours: str(fd, "opening_hours") ?? "",
    estimate_disclaimer: str(fd, "estimate_disclaimer") ?? "",
  };
  return run(async (tx) => {
    for (const [k, v] of Object.entries(values)) {
      await tx`insert into app_settings (key, value, updated_at) values (${k}, ${tx.json(v)}, now())
               on conflict (key) do update set value = excluded.value, updated_at = now()`;
    }
  }, "Pengaturan tersimpan.");
}

// =====================================================================
// LEAD KONSULTASI
// =====================================================================
const LEAD = ["baru", "dihubungi", "survey", "penawaran", "deal", "batal"];
export async function saveLead(_: ActionState, fd: FormData): Promise<ActionState> {
  const id = uuid(fd, "id");
  const status = str(fd, "status");
  if (!id || !LEAD.includes(status ?? "")) return { error: "Data tidak valid." };
  return run(async (tx) => {
    await tx`update consultations set status = ${status}::lead_status, admin_notes = ${str(fd, "admin_notes")} where id = ${id}`;
  }, "Lead tersimpan.");
}

export async function deleteLead(_: ActionState, fd: FormData): Promise<ActionState> {
  const id = uuid(fd, "id");
  if (!id) return { error: "Data tidak valid." };
  const r = await run(async (tx) => { await tx`delete from consultations where id = ${id}`; }, "Lead dihapus.");
  if (r?.error) return r;
  redirect("/admin/lead");
}

// =====================================================================
// SERVICE
// =====================================================================
const SVC = ["draft", "baru", "dinilai", "dijadwalkan", "dikerjakan", "selesai", "batal"];
const LEVEL = ["ringan", "sedang", "berat", "belum_dinilai"];
export async function saveService(_: ActionState, fd: FormData): Promise<ActionState> {
  const id = uuid(fd, "id");
  const status = str(fd, "status");
  const level = str(fd, "damage_level_admin");
  if (!id || !SVC.includes(status ?? "") || !LEVEL.includes(level ?? "")) return { error: "Data tidak valid." };
  const min = money(fd, "repair_cost_min");
  const max = money(fd, "repair_cost_max");
  if (min !== null && max !== null && min > max) return { error: "Biaya minimum lebih besar dari maksimum." };
  const sched = str(fd, "scheduled_at");
  const schedTs = sched && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(sched) ? sched + ":00+07:00" : null;
  return run(async (tx) => {
    await tx`update service_requests set status = ${status}::service_status, damage_level_admin = ${level}::damage_level,
             visit_fee_final = ${money(fd, "visit_fee_final")}, repair_cost_min = ${min}, repair_cost_max = ${max},
             scheduled_at = ${schedTs}::timestamptz, admin_notes = ${str(fd, "admin_notes")} where id = ${id}`;
  }, "Service tersimpan.");
}

export async function deleteService(_: ActionState, fd: FormData): Promise<ActionState> {
  const id = uuid(fd, "id");
  if (!id) return { error: "Data tidak valid." };
  const admin = await requireAdmin();
  let files: string[] = [];
  try {
    await withTx(admin.email, async (tx) => {
      const ph = await tx<{ storage_path: string; thumb_path: string | null }[]>`
        select storage_path, thumb_path from service_request_photos where service_request_id = ${id}`;
      files = ph.flatMap((x) => [x.storage_path, x.thumb_path ?? ""]);
      await tx`delete from service_requests where id = ${id}`;
    });
  } catch (e) {
    return { error: dbError(e) };
  }
  await removeFiles("service", files);
  refresh();
  redirect("/admin/service");
}

export async function saveCustomerNote(_: ActionState, fd: FormData): Promise<ActionState> {
  const id = uuid(fd, "customer_id");
  if (!id) return { error: "Customer tidak valid." };
  return run(async (tx) => { await tx`update customers set notes = ${str(fd, "notes")} where id = ${id}`; }, "Catatan customer tersimpan.");
}

// =====================================================================
// ZONA & TARIF
// =====================================================================
export async function createZone(_: ActionState, fd: FormData): Promise<ActionState> {
  const name = str(fd, "name");
  if (!name) return { error: "Nama zona wajib diisi." };
  return run(async (tx) => {
    await tx`insert into zones (name, requires_confirmation, sort_order) values (${name}, ${bool(fd, "requires_confirmation")}, ${await sortNext(tx, "zones")})`;
  }, "Zona ditambahkan.");
}

export async function saveZone(_: ActionState, fd: FormData): Promise<ActionState> {
  const id = uuid(fd, "id");
  const name = str(fd, "name");
  if (!id || !name) return { error: "Nama zona wajib diisi." };
  const rates = { service_visit: money(fd, "service_visit"), service_minimum: money(fd, "service_minimum"), survey: money(fd, "survey") };
  return run(async (tx) => {
    await tx`update zones set name = ${name}, description = ${str(fd, "description")}, requires_confirmation = ${bool(fd, "requires_confirmation")},
             is_active = ${bool(fd, "is_active")} where id = ${id}`;
    for (const [type, amount] of Object.entries(rates)) {
      const [cur] = await tx<{ amount: number }[]>`select amount from current_zone_rates where zone_id = ${id} and rate_type = ${type}::rate_type`;
      if (amount === null) {
        if (cur) await tx`update zone_rates set is_active = false where zone_id = ${id} and rate_type = ${type}::rate_type and is_active`;
      } else if (!cur || cur.amount !== amount) {
        await tx`insert into zone_rates (zone_id, rate_type, amount, effective_from) values (${id}, ${type}::rate_type, ${amount}, current_date)
                 on conflict (zone_id, rate_type, effective_from) do update set amount = excluded.amount, is_active = true`;
      }
    }
  }, "Zona & tarif tersimpan.");
}

export async function deleteZone(_: ActionState, fd: FormData): Promise<ActionState> {
  const id = uuid(fd, "id");
  if (!id) return { error: "Zona tidak valid." };
  return run(async (tx) => { await tx`delete from zones where id = ${id}`; }, "Zona dihapus. Kecamatannya kembali 'belum diatur'.");
}

export async function saveDistricts(_: ActionState, fd: FormData): Promise<ActionState> {
  const reg = str(fd, "regency");
  if (!reg || !/^\d{2}\.\d{2}$/.test(reg)) return { error: "Kab/kota tidak valid." };
  return run(async (tx) => {
    await tx`update regencies set is_served = ${bool(fd, "regency_served")} where code = ${reg}`;
    const ds = await tx<{ code: string }[]>`select code from districts where regency_code = ${reg}`;
    for (const d of ds) {
      const z = fd.get(`zone_${d.code}`);
      await tx`update districts set zone_id = ${isUuid(z) ? z : null}, is_served = ${bool(fd, `served_${d.code}`)} where code = ${d.code}`;
    }
  }, "Pembagian zona tersimpan.");
}

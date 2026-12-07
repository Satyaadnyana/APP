"use server";

import { withTx, sql, type Tx } from "../db";
import { billableQty, normPhone, phoneOk, type PricingMethod } from "../format";
import { isUuid } from "../form";
import { makeSlots, under } from "../storage";
import type { UploadSlot } from "../image";

/**
 * Aksi untuk pengunjung (tanpa login). Data pribadi hanya ditulis di sini,
 * di server, dan tidak pernah bisa dibaca balik oleh pengunjung.
 */

async function upsertCustomer(tx: Tx, name: string, phone: string): Promise<string> {
  const [c] = await tx<{ id: string }[]>`
    insert into customers (name, phone) values (${name}, ${phone})
    on conflict (phone) do update set name = excluded.name
    returning id`;
  return c.id;
}

// ---------------------------------------------------------------------------
// KONSULTASI DESAIN → lead RR-… (harga dihitung ulang di server)
// ---------------------------------------------------------------------------
export type ConsultInput = {
  mode: "per_ruangan" | "per_item";
  roomId: string | null;
  itemId: string | null;
  modelId: string | null;
  modelName: string | null;
  materialId: string;
  rows: { itemId: string; p: number; l: number; t: number; on: boolean }[];
  note: string;
  name: string;
  phone: string;
  website?: string; // honeypot (harus kosong)
};

export type ConsultResult = { ok: true; code: string; total: number | null } | { ok: false; error: string };

export async function createConsultation(input: ConsultInput): Promise<ConsultResult> {
  if (input.website) return { ok: false, error: "Ditolak." };
  if (!isUuid(input.materialId)) return { ok: false, error: "Pilih bahan dulu." };
  const mode = input.mode === "per_ruangan" ? "per_ruangan" : "per_item";
  const name = String(input.name ?? "").trim().slice(0, 80);
  const phone = normPhone(input.phone ?? "");
  if (input.phone && !phoneOk(phone)) return { ok: false, error: "Nomor WhatsApp belum valid." };
  if (phone && name.length < 2) return { ok: false, error: "Isi nama kamu (minimal 2 huruf)." };

  const db = sql();
  // Item yang boleh dihitung: isi paket ruangan, atau satu item
  let allowed: string[] = [];
  let roomId: string | null = null;
  if (mode === "per_ruangan") {
    if (!isUuid(input.roomId)) return { ok: false, error: "Pilih ruangan dulu." };
    const r = await db<{ item_category_id: string }[]>`
      select ri.item_category_id from room_item_categories ri join rooms r on r.id = ri.room_id
      where ri.room_id = ${input.roomId} and r.is_active`;
    if (!r.length) return { ok: false, error: "Ruangan tidak ditemukan." };
    allowed = r.map((x) => x.item_category_id);
    roomId = input.roomId;
  } else {
    if (!isUuid(input.itemId)) return { ok: false, error: "Pilih item dulu." };
    allowed = [input.itemId];
  }
  const want = (input.rows ?? []).filter((r) => r && r.on !== false && allowed.includes(r.itemId)).slice(0, 20);
  if (!want.length) return { ok: false, error: "Minimal satu item harus ikut dihitung." };

  const [mat] = await db<{ id: string; name: string }[]>`select id, name from materials where id = ${input.materialId} and is_active`;
  if (!mat) return { ok: false, error: "Bahan tidak ditemukan." };
  const itemRows = await db<{ id: string; name: string; pricing_method: PricingMethod; has_inner_lining: boolean;
    unit_price: number | null; base_price: number | null }[]>`
    select i.id, i.name, i.pricing_method, i.has_inner_lining, pm.unit_price, pm.base_price
    from item_categories i
    left join price_matrix pm on pm.item_category_id = i.id and pm.material_id = ${mat.id}
    where i.is_active and i.id in ${db(want.map((w) => w.itemId))}`;
  const [{ min }] = await db<{ min: number }[]>`
    select coalesce((select (value #>> '{}')::numeric from app_settings where key = 'min_billable_meter'), 1) as min`;

  let modelId: string | null = null;
  let modelName: string | null = (input.modelName ?? "").trim().slice(0, 80) || null;
  if (isUuid(input.modelId)) {
    const [m] = await db<{ id: string; name: string }[]>`select id, name from design_models where id = ${input.modelId} and is_active`;
    if (m) { modelId = m.id; modelName = m.name; }
  }

  const lines = want.flatMap((w) => {
    const it = itemRows.find((x) => x.id === w.itemId);
    if (!it) return [];
    const p = clampCm(w.p), l = clampCm(w.l), t = clampCm(w.t);
    const q = billableQty(it.pricing_method, p, l, t, min);
    if (q === null) return [];
    const unit = it.unit_price;
    return [{
      it, p, l, t, q,
      unit: unit ?? 0,
      discount: unit !== null && it.base_price !== null ? it.base_price - unit : 0,
      subtotal: unit !== null ? Math.round(q * unit) : 0,
      priced: unit !== null,
    }];
  });
  if (!lines.length) return { ok: false, error: "Lengkapi ukuran (panjang/tinggi) minimal satu item." };
  const allPriced = lines.every((x) => x.priced);
  const total = allPriced ? lines.reduce((a, x) => a + x.subtotal, 0) : null;

  try {
    const code = await withTx(null, async (tx) => {
      const customerId = phone ? await upsertCustomer(tx, name, phone) : null;
      const [c] = await tx<{ id: string; code: string }[]>`
        insert into consultations (customer_id, service, mode, room_id, model_id, material_id, notes, estimated_total, source)
        values (${customerId}, 'design_build', ${mode}, ${roomId}, ${modelId}, ${mat.id},
                ${String(input.note ?? "").trim().slice(0, 1000) || null}, ${total}, 'web')
        returning id, code`;
      for (const x of lines) {
        await tx`
          insert into consultation_items (consultation_id, item_category_id, model_id, material_id, item_name, model_name,
            material_name, pricing_method, length_cm, height_cm, width_cm, has_inner_lining, quantity, billable_qty,
            unit_price, discount_per_unit, subtotal)
          values (${c.id}, ${x.it.id}, ${modelId}, ${mat.id}, ${x.it.name}, ${modelName}, ${mat.name}, ${x.it.pricing_method},
            ${x.p}, ${x.t}, ${x.l}, ${x.it.has_inner_lining}, 1, ${x.q}, ${x.unit}, ${x.discount}, ${x.subtotal})`;
      }
      return c.code;
    });
    return { ok: true, code, total };
  } catch (e) {
    console.error("[createConsultation]", e);
    return { ok: false, error: "Gagal menyimpan konsultasi. Coba lagi, atau langsung chat admin." };
  }
}

const clampCm = (v: unknown) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) && n > 0 ? Math.min(n, 5000) : 0;
};

// ---------------------------------------------------------------------------
// SERVICE FURNITURE → tiket SV-… (draft → upload foto → baru)
// ---------------------------------------------------------------------------
export type ServiceInput = {
  name: string;
  phone: string;
  district: string;
  address: string;
  postal: string;
  itemId: string | null; // null = Lainnya
  itemText: string;
  issue: string;
  level: "ringan" | "sedang" | "berat" | "belum_dinilai";
  photoCount: number;
  ext: "webp" | "jpg";
  consent: boolean;
  website?: string;
};

export type StartResult = { ok: true; id: string; code: string; slots: UploadSlot[] } | { ok: false; error: string };

export async function startService(input: ServiceInput): Promise<StartResult> {
  if (input.website) return { ok: false, error: "Ditolak." };
  const name = String(input.name ?? "").trim().slice(0, 80);
  const phone = normPhone(input.phone);
  const address = String(input.address ?? "").trim().slice(0, 500);
  const postal = String(input.postal ?? "").trim();
  const issue = String(input.issue ?? "").trim().slice(0, 2000);
  const district = String(input.district ?? "");
  const count = Math.floor(Number(input.photoCount));
  const level = (["ringan", "sedang", "berat"] as const).includes(input.level as "ringan") ? input.level : "belum_dinilai";

  if (name.length < 2 || !phoneOk(phone)) return { ok: false, error: "Nama & nomor HP belum lengkap." };
  if (!/^\d{2}\.\d{2}\.\d{2}$/.test(district)) return { ok: false, error: "Pilih kecamatan." };
  if (address.length < 10) return { ok: false, error: "Alamat terlalu singkat." };
  if (!/^\d{5}$/.test(postal)) return { ok: false, error: "Kode pos harus 5 digit." };
  if (issue.length < 10) return { ok: false, error: "Ceritakan kerusakannya (minimal 10 huruf)." };
  if (!input.consent) return { ok: false, error: "Centang persetujuan data dulu." };
  if (!(count >= 1 && count <= 8)) return { ok: false, error: "Unggah 1–8 foto kerusakan." };
  if (input.itemId !== null && !isUuid(input.itemId)) return { ok: false, error: "Jenis furnitur tidak valid." };

  const db = sql();
  const [q] = await db<{ district_ok: boolean; postal_ok: boolean; zone_id: string | null; visit_fee: number | null;
    minimum_charge: number | null; requires_confirmation: boolean }[]>`
    select * from get_service_quote(${district}, ${postal})`;
  if (!q?.district_ok) return { ok: false, error: "Kecamatan ini belum kami layani." };
  if (!q.postal_ok) return { ok: false, error: "Kode pos tidak cocok dengan kecamatan." };

  let itemId: string | null = null;
  if (input.itemId) {
    const [it] = await db<{ id: string }[]>`select id from item_categories where id = ${input.itemId}`;
    itemId = it?.id ?? null;
  }

  try {
    const svc = await withTx(null, async (tx) => {
      const customerId = await upsertCustomer(tx, name, phone);
      const [a] = await tx<{ id: string }[]>`
        insert into customer_addresses (customer_id, district_code, address_line, postal_code)
        values (${customerId}, ${district}, ${address}, ${postal}) returning id`;
      const [s] = await tx<{ id: string; code: string }[]>`
        insert into service_requests (customer_id, address_id, item_category_id, item_description, problem_description,
          damage_level_customer, zone_id, visit_fee_quoted, minimum_charge, fee_needs_confirmation, status)
        values (${customerId}, ${a.id}, ${itemId}, ${String(input.itemText ?? "").trim().slice(0, 200) || null}, ${issue},
          ${level}, ${q.zone_id}, ${q.visit_fee}, ${q.minimum_charge}, ${q.requires_confirmation}, 'draft')
        returning id, code`;
      return s;
    });
    const slots = await makeSlots("service", svc.id, count, input.ext === "jpg" ? "jpg" : "webp");
    return { ok: true, id: svc.id, code: svc.code, slots };
  } catch (e) {
    console.error("[startService]", e);
    return { ok: false, error: "Gagal menyimpan permintaan. Coba lagi." };
  }
}

export type FinishInput = {
  id: string;
  code: string;
  photos: { path: string; thumb: string; width: number; height: number; size: number }[];
};

export async function finishService(input: FinishInput): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!isUuid(input.id)) return { ok: false, error: "Tiket tidak valid." };
  const photos = (input.photos ?? []).filter((p) => under(input.id, p.path) && under(input.id, p.thumb)).slice(0, 8);
  if (!photos.length) return { ok: false, error: "Foto belum terunggah." };
  try {
    await withTx(null, async (tx) => {
      const [s] = await tx<{ id: string }[]>`
        select id from service_requests where id = ${input.id} and code = ${input.code} and status = 'draft' for update`;
      if (!s) throw Object.assign(new Error("not draft"), { code: "NOT_DRAFT" });
      let i = 0;
      for (const p of photos) {
        await tx`
          insert into service_request_photos (service_request_id, storage_path, thumb_path, width, height, size_bytes, sort_order)
          values (${s.id}, ${p.path}, ${p.thumb}, ${Math.round(p.width) || null}, ${Math.round(p.height) || null},
                  ${Math.round(p.size) || null}, ${i++})
          on conflict (storage_path) do nothing`;
      }
      await tx`update service_requests set status = 'baru', submitted_at = now() where id = ${s.id}`;
    });
    return { ok: true };
  } catch (e) {
    if ((e as { code?: string }).code === "NOT_DRAFT") return { ok: false, error: "Tiket ini sudah terkirim." };
    console.error("[finishService]", e);
    return { ok: false, error: "Gagal menyimpan foto. Coba kirim lagi." };
  }
}

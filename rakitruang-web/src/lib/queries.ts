import "server-only";
import { cache } from "react";
import { sql } from "./db";
import { mediaUrl } from "./media";
import { PORTFOLIO_SLUG } from "./portfolio";
import type { PricingMethod } from "./format";

// ---------------------------------------------------------------------------
// Pengaturan & foto halaman
// ---------------------------------------------------------------------------
export type Settings = {
  whatsapp: string;
  instagram: string;
  workshopAddress: string;
  openingHours: string;
  disclaimer: string;
  minMeter: number;
  maxServicePhotos: number;
};

export const getSettings = cache(async (): Promise<Settings> => {
  const rows = await sql()<{ key: string; value: unknown }[]>`select key, value from app_settings`;
  const m = new Map(rows.map((r) => [r.key, r.value]));
  const s = (k: string, d = "") => (typeof m.get(k) === "string" ? (m.get(k) as string) : d);
  const n = (k: string, d: number) => (typeof m.get(k) === "number" ? (m.get(k) as number) : Number(m.get(k)) || d);
  return {
    whatsapp: s("whatsapp_admin").replace(/[^0-9]/g, ""),
    instagram: s("instagram", "rakitruang.studio").replace(/^@/, ""),
    workshopAddress: s("workshop_address"),
    openingHours: s("opening_hours"),
    disclaimer: s("estimate_disclaimer", "Estimasi awal, harga final setelah survey & desain."),
    minMeter: n("min_billable_meter", 1),
    maxServicePhotos: n("max_service_photos", 8),
  };
});

export type Media = { url: string; alt: string };
export const getSiteMedia = cache(async (): Promise<Record<string, Media>> => {
  const rows = await sql()<{ slot: string; storage_path: string | null; alt: string | null }[]>`
    select slot, storage_path, alt from site_media`;
  const out: Record<string, Media> = {};
  rows.forEach((r) => (out[r.slot] = { url: mediaUrl(r.storage_path), alt: r.alt ?? "" }));
  return out;
});

// ---------------------------------------------------------------------------
// Katalog (dipakai Beranda & Konsultasi)
// ---------------------------------------------------------------------------
export type Item = {
  id: string; slug: string; name: string; method: PricingMethod; lining: boolean;
  d: [number, number, number]; img: string; desc: string | null;
};
export type Room = { id: string; slug: string; name: string; img: string; items: string[] };
export type Material = {
  id: string; slug: string; name: string; desc: string | null; fit: string | null; img: string;
  /** harga umum per meter (null = menyusul) */ price: number | null;
  /** harga satuan termurah dari semua item (untuk label "Mulai …") */ fromPrice: number | null;
};
/** Harga final per item × material, dari view price_matrix. key = `${itemId}:${materialId}` */
export type PriceCell = { unit: number; base: number; source: "khusus" | "umum" };
export type ModelPhoto = { url: string; thumb: string; alt: string; item: string | null };
export type Model = {
  id: string; slug: string; name: string; style: string | null; description: string | null; roomId: string | null;
  items: string[]; dims: Record<string, [number | null, number | null, number | null]>; photos: ModelPhoto[];
};

export type Catalog = {
  rooms: Room[]; items: Item[]; materials: Material[]; models: Model[];
  prices: Record<string, PriceCell>;
};

export const getCatalog = cache(async (): Promise<Catalog> => {
  const db = sql();
  const [items, rooms, roomItems, mats, matrix, cards, modelItems] = await Promise.all([
    db<{ id: string; slug: string; name: string; pricing_method: PricingMethod; has_inner_lining: boolean;
      default_length_cm: number | null; default_width_cm: number | null; default_height_cm: number | null;
      cover_path: string | null; description: string | null }[]>`
      select id, slug, name, pricing_method, has_inner_lining, default_length_cm, default_width_cm,
             default_height_cm, cover_path, description
      from item_categories where is_active order by sort_order, name`,
    db<{ id: string; slug: string; name: string; cover_path: string | null }[]>`
      select id, slug, name, cover_path from rooms where is_active order by sort_order, name`,
    db<{ room_id: string; item_category_id: string }[]>`
      select room_id, item_category_id from room_item_categories order by sort_order`,
    db<{ id: string; slug: string; name: string; description: string | null; fit_for: string | null;
      image_path: string | null; price: number | null }[]>`
      select m.id, m.slug, m.name, m.description, m.fit_for, m.image_path,
             (select price_per_unit from current_material_prices p
               where p.material_id = m.id and p.item_category_id is null) as price
      from materials m where m.is_active order by m.sort_order, m.name`,
    db<{ item_category_id: string; material_id: string; unit_price: number | null; base_price: number | null;
      price_source: "khusus" | "umum" | null }[]>`
      select item_category_id, material_id, unit_price, base_price, price_source from price_matrix`,
    db<{ id: string; slug: string; name: string; style: string | null; description: string | null; room_id: string | null;
      photos: { path: string; thumb: string; alt: string | null; item: string | null }[] | null; sort_order: number }[]>`
      select c.id, c.slug, c.name, c.style, m.description, c.room_id, c.photos, m.sort_order
      from public_model_cards c join design_models m on m.id = c.id
      order by m.sort_order, c.name`,
    db<{ model_id: string; item_category_id: string; default_length_cm: number | null;
      default_width_cm: number | null; default_height_cm: number | null }[]>`
      select model_id, item_category_id, default_length_cm, default_width_cm, default_height_cm
      from design_model_items order by sort_order`,
  ]);

  const prices: Record<string, PriceCell> = {};
  const minByMat = new Map<string, number>();
  matrix.forEach((r) => {
    if (r.unit_price === null || r.price_source === null) return;
    prices[`${r.item_category_id}:${r.material_id}`] = { unit: r.unit_price, base: r.base_price ?? r.unit_price, source: r.price_source };
    const cur = minByMat.get(r.material_id);
    if (cur === undefined || r.unit_price < cur) minByMat.set(r.material_id, r.unit_price);
  });
  const activeItems = new Set(items.map((i) => i.id));

  return {
    items: items.map((i) => ({
      id: i.id, slug: i.slug, name: i.name, method: i.pricing_method, lining: i.has_inner_lining,
      d: [i.default_length_cm ?? 100, i.default_width_cm ?? 60, i.default_height_cm ?? 80],
      img: mediaUrl(i.cover_path), desc: i.description,
    })),
    rooms: rooms.map((r) => ({
      id: r.id, slug: r.slug, name: r.name, img: mediaUrl(r.cover_path),
      items: roomItems.filter((x) => x.room_id === r.id && activeItems.has(x.item_category_id)).map((x) => x.item_category_id),
    })),
    materials: mats.map((m) => ({
      id: m.id, slug: m.slug, name: m.name, desc: m.description, fit: m.fit_for, img: mediaUrl(m.image_path),
      price: m.price, fromPrice: minByMat.get(m.id) ?? null,
    })),
    models: cards.map((c) => {
      const mi = modelItems.filter((x) => x.model_id === c.id && activeItems.has(x.item_category_id));
      return {
        id: c.id, slug: c.slug, name: c.name, style: c.style, description: c.description, roomId: c.room_id,
        items: mi.map((x) => x.item_category_id),
        dims: Object.fromEntries(mi.map((x) => [x.item_category_id, [x.default_length_cm, x.default_width_cm, x.default_height_cm]])),
        photos: (c.photos ?? []).map((p) => ({ url: mediaUrl(p.path), thumb: mediaUrl(p.thumb), alt: p.alt ?? "", item: p.item })),
      };
    }),
    prices,
  };
});

// ---------------------------------------------------------------------------
// Portofolio
// ---------------------------------------------------------------------------
export type Project = {
  id: string; title: string; location: string | null; description: string | null; roomName: string | null;
  cover: string; photos: { url: string; thumb: string; alt: string }[];
};

export const getProjects = cache(async (): Promise<Project[]> => {
  const rows = await sql()<{ id: string; title: string; location: string | null; description: string | null;
    room: string | null; cover_path: string | null;
    photos: { path: string; thumb: string | null; alt: string | null }[] | null }[]>`
    select p.id, p.title, p.location, p.description, r.name as room, p.cover_path,
           (select jsonb_agg(jsonb_build_object('path', i.storage_path, 'thumb', i.thumb_path, 'alt', i.alt) order by i.sort_order)
              from project_images i where i.project_id = p.id) as photos
    from projects p left join rooms r on r.id = p.room_id
    where p.is_published and p.slug <> ${PORTFOLIO_SLUG}
    order by p.sort_order, p.completed_at desc nulls last, p.created_at desc`;
  return rows.map((p) => {
    const photos = (p.photos ?? []).map((x) => ({ url: mediaUrl(x.path, "portfolio"), thumb: mediaUrl(x.thumb ?? x.path, "portfolio"), alt: x.alt ?? p.title }));
    return {
      id: p.id, title: p.title, location: p.location, description: p.description, roomName: p.room,
      cover: p.cover_path ? mediaUrl(p.cover_path, "portfolio") : (photos[0]?.thumb ?? ""), photos,
    };
  });
});

/** Portofolio PDF (halaman sudah jadi gambar). null = belum diupload / disembunyikan. */
export type Portfolio = { title: string; updated: string | null; pages: { url: string; thumb: string; alt: string }[] };
export const getPortfolio = cache(async (): Promise<Portfolio | null> => {
  const db = sql();
  const [p] = await db<{ id: string; title: string; completed_at: string | null }[]>`
    select id, title, completed_at::text from projects where slug = ${PORTFOLIO_SLUG} and is_published`;
  if (!p) return null;
  const imgs = await db<{ storage_path: string; thumb_path: string | null; alt: string | null }[]>`
    select storage_path, thumb_path, alt from project_images where project_id = ${p.id} order by sort_order, id`;
  if (!imgs.length) return null;
  return {
    title: p.title,
    updated: p.completed_at,
    pages: imgs.map((x, i) => ({
      url: mediaUrl(x.storage_path, "portfolio"),
      thumb: mediaUrl(x.thumb_path ?? x.storage_path, "portfolio"),
      alt: x.alt ?? `Halaman ${i + 1}`,
    })),
  };
});

// ---------------------------------------------------------------------------
// Wilayah untuk form Service: kab/kota → kecamatan → kode pos
// ---------------------------------------------------------------------------
export type Regency = { c: string; n: string; d: { c: string; n: string; z: string[] }[] };

export const getRegions = cache(async (): Promise<Regency[]> => {
  const db = sql();
  const [regs, dists, zips] = await Promise.all([
    db<{ code: string; name: string; type: string }[]>`
      select code, name, type from regencies where is_served order by type desc, name`,
    db<{ code: string; regency_code: string; name: string }[]>`
      select code, regency_code, name from districts where is_served order by name`,
    db<{ district_code: string; postal_code: string }[]>`
      select district_code, postal_code from district_postal_codes order by postal_code`,
  ]);
  const zipMap = new Map<string, string[]>();
  zips.forEach((z) => zipMap.set(z.district_code, [...(zipMap.get(z.district_code) ?? []), z.postal_code]));
  return regs.map((r) => ({
    c: r.code,
    n: (r.type === "kota" ? "Kota " : "Kab. ") + r.name,
    d: dists.filter((d) => d.regency_code === r.code).map((d) => ({ c: d.code, n: d.name, z: zipMap.get(d.code) ?? [] })),
  }));
});

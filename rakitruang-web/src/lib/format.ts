/** Format & aturan bersama (dipakai server dan browser). */

export const rp = (n: number) => "Rp " + Math.round(n).toLocaleString("id-ID");
export const num = (n: number) => n.toLocaleString("id-ID", { maximumFractionDigits: 2 });

/** "Rp 3,3 jt" — label ringkas untuk kartu. */
export function rpShort(n: number): string {
  if (n >= 1_000_000) return "Rp " + (n / 1_000_000).toLocaleString("id-ID", { maximumFractionDigits: 1 }) + " jt";
  if (n >= 1_000) return "Rp " + Math.round(n / 1_000).toLocaleString("id-ID") + " rb";
  return rp(n);
}

/** 0812-xxx / +62 812 / 812xxx → 62812xxx (format kolom customers.phone). */
export function normPhone(raw: string): string {
  let p = String(raw || "").replace(/[^0-9]/g, "");
  if (p.startsWith("0")) p = "62" + p.slice(1);
  if (p.startsWith("8")) p = "62" + p;
  return p;
}
export const phoneOk = (p: string) => /^62[0-9]{8,13}$/.test(p);

export type PricingMethod = "per_meter_lari" | "per_meter_persegi" | "per_unit";

/**
 * Jumlah yang ditagih (m²):
 *   per_meter_persegi = 2 sisi terpanjang dari P/L/T, sisi < 1 m dihitung 1 m
 *                       (mis. 150×50×250 cm → 2,5 × 1,5 = 3,75 m²; 50×60×200 cm → 2 × 1 = 2 m²)
 *   per_meter_lari    = sudah tidak dipakai; dihitung sama dengan m² (data lama tetap aman)
 *   per_unit          = 1
 */
export function billableQty(method: PricingMethod, p: number, l: number, t: number, minM = 1): number | null {
  if (method === "per_unit") return 1;
  const s = billableSides(p, l, t, minM);
  return s ? Math.round(s[0] * s[1] * 100) / 100 : null;
}

/** Dua sisi (meter) yang dikalikan untuk m², sudah dibulatkan ke minimum. */
export function billableSides(p: number, l: number, t: number, minM = 1): [number, number] | null {
  const a = [p, l, t].map((x) => (x || 0) / 100).sort((x, y) => y - x);
  if (!(a[0] > 0)) return null;
  return [Math.max(minM, a[0]), Math.max(minM, a[1])];
}

export const methodLabel: Record<PricingMethod, string> = {
  per_meter_lari: "Per m² (2 sisi terpanjang)",
  per_meter_persegi: "Per m² (2 sisi terpanjang)",
  per_unit: "Per unit",
};
export const unitSuffix: Record<PricingMethod, string> = { per_meter_lari: "m", per_meter_persegi: "m²", per_unit: "unit" };

export function slugify(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60) || "item";
}

export const waLink = (phone: string, text: string) => `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;

export function fmtDate(d: string | Date | null): string {
  if (!d) return "-";
  const x = typeof d === "string" ? new Date(d) : d;
  return x.toLocaleString("id-ID", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" });
}

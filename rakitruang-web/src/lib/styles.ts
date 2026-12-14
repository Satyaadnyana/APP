/** Saran gaya desain di admin (boleh ketik gaya lain). */
export const STYLE_SUGGESTIONS = ["Minimalis Modern", "Japandi", "Skandinavia", "Industrial", "Klasik Modern", "Kontemporer", "Rustic", "Luxury", "Tropis", "Coastal"];

/**
 * Rapikan gaya yang diketik admin supaya penulisannya seragam:
 * spasi berlebih dibuang, dan bila sama (tanpa beda huruf besar/kecil) dengan
 * gaya yang sudah ada / saran, pakai penulisan yang sudah ada itu.
 * Gaya baru ditulis Huruf Kapital Tiap Kata.
 */
export function normStyle(input: string | null, existing: string[]): string | null {
  const t = (input ?? "").replace(/\s+/g, " ").trim().slice(0, 60);
  if (!t) return null;
  const hit = [...existing, ...STYLE_SUGGESTIONS].find((s) => s.toLowerCase() === t.toLowerCase());
  if (hit) return hit;
  return t.replace(/(^|[\s/-])(\p{L})/gu, (_, sep: string, ch: string) => sep + ch.toUpperCase());
}

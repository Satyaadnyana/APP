/** URL foto publik di Supabase Storage (bucket catalog & portfolio). Aman di server & browser. */
const BASE = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").replace(/\/(rest\/v1\/?)?$/, "").replace(/\/+$/, "");

export type PublicBucket = "catalog" | "portfolio";

export function mediaUrl(path: string | null | undefined, bucket: PublicBucket = "catalog"): string {
  if (!path) return "";
  if (/^https?:\/\//.test(path)) return path;
  return `${BASE}/storage/v1/object/public/${bucket}/${path}`;
}

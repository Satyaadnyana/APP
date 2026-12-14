"use client";

/**
 * Kompres foto di browser sebelum upload (Supabase Free Plan: storage 1 GB,
 * egress 5 GB/bulan, tanpa transformasi gambar).
 *   foto penuh ±1600 px (±300 KB) + thumbnail ±600 px (±50 KB), WebP.
 * Safari lama tidak bisa encode WebP → otomatis JPEG.
 */
export type Compressed = { blob: Blob; type: string; ext: string; width: number; height: number };
/** Area potong dalam pecahan 0–1 dari lebar/tinggi foto. */
export type Crop = { x: number; y: number; w: number; h: number };
type Rect = { sx: number; sy: number; sw: number; sh: number };

async function load(file: File): Promise<{ src: CanvasImageSource; w: number; h: number; close: () => void }> {
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
    return { src: bmp, w: bmp.width, h: bmp.height, close: () => bmp.close() };
  } catch {
    // Fallback (mis. HEIC di Safari): biarkan <img> yang mendekode
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.decoding = "async";
    img.src = url;
    await img.decode();
    return { src: img, w: img.naturalWidth, h: img.naturalHeight, close: () => URL.revokeObjectURL(url) };
  }
}

async function encode(src: CanvasImageSource, r: Rect, max: number, quality: number): Promise<Compressed> {
  const { sw: w, sh: h } = r;
  const scale = Math.min(1, max / Math.max(w, h));
  const cw = Math.max(1, Math.round(w * scale));
  const ch = Math.max(1, Math.round(h * scale));
  const canvas = document.createElement("canvas");
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Browser tidak mendukung kompresi foto.");
  ctx.drawImage(src, r.sx, r.sy, r.sw, r.sh, 0, 0, cw, ch);
  const toBlob = (type: string) => new Promise<Blob | null>((res) => canvas.toBlob(res, type, quality));
  let blob = await toBlob("image/webp");
  if (!blob || blob.type !== "image/webp") blob = await toBlob("image/jpeg");
  if (!blob) throw new Error("Gagal memproses foto.");
  const type = blob.type;
  return { blob, type, ext: type === "image/webp" ? "webp" : "jpg", width: cw, height: ch };
}

export async function compressPair(file: File, crop?: Crop | null): Promise<{ full: Compressed; thumb: Compressed }> {
  if (!file.type.startsWith("image/") && !/\.(heic|heif)$/i.test(file.name)) throw new Error(`${file.name} bukan foto.`);
  const img = await load(file);
  try {
    const c = crop ?? { x: 0, y: 0, w: 1, h: 1 };
    const sx = Math.round(c.x * img.w), sy = Math.round(c.y * img.h);
    const r: Rect = { sx, sy, sw: Math.max(1, Math.min(img.w - sx, Math.round(c.w * img.w))), sh: Math.max(1, Math.min(img.h - sy, Math.round(c.h * img.h))) };
    const full = await encode(img.src, r, 1600, 0.82);
    const thumb = await encode(img.src, r, 600, 0.75);
    return { full, thumb };
  } finally {
    img.close();
  }
}

/** Kompres gambar dari canvas (mis. halaman PDF) jadi pasangan foto penuh + thumbnail. */
export async function compressCanvas(canvas: HTMLCanvasElement, max = 2000): Promise<{ full: Compressed; thumb: Compressed }> {
  const r: Rect = { sx: 0, sy: 0, sw: canvas.width, sh: canvas.height };
  const full = await encode(canvas, r, max, 0.85);
  const thumb = await encode(canvas, r, 480, 0.75);
  return { full, thumb };
}

/** Slot upload yang dibuat server (path + token signed upload URL). */
export type UploadSlot = { bucket: string; path: string; token: string; thumbPath: string; thumbToken: string };
export type Uploaded = { path: string; thumb: string; width: number; height: number; size: number };

/** Upload langsung dari browser ke Storage memakai signed upload URL (tanpa lewat server). */
export async function uploadPair(slot: UploadSlot, pair: { full: Compressed; thumb: Compressed }): Promise<Uploaded> {
  const { createClient } = await import("@supabase/supabase-js");
  const url = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").replace(/\/(rest\/v1\/?)?$/, "").replace(/\/+$/, "");
  const sb = createClient(url, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "", { auth: { persistSession: false } });
  const bucket = sb.storage.from(slot.bucket);
  const opts = (type: string) => ({ contentType: type, cacheControl: "31536000", upsert: false });
  const a = await bucket.uploadToSignedUrl(slot.path, slot.token, pair.full.blob, opts(pair.full.type));
  if (a.error) throw new Error("Upload foto gagal: " + a.error.message);
  const b = await bucket.uploadToSignedUrl(slot.thumbPath, slot.thumbToken, pair.thumb.blob, opts(pair.thumb.type));
  if (b.error) throw new Error("Upload thumbnail gagal: " + b.error.message);
  return { path: slot.path, thumb: slot.thumbPath, width: pair.full.width, height: pair.full.height, size: pair.full.blob.size };
}

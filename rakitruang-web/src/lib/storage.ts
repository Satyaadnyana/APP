import "server-only";
import { randomUUID } from "node:crypto";
import { storageAdmin } from "./supabase/server";
import type { UploadSlot } from "./image";

export type Bucket = "catalog" | "portfolio" | "service";

/**
 * Buat slot upload (foto penuh + thumbnail) di bawah prefix tertentu.
 * Path ditentukan server, jadi browser tidak bisa menulis ke tempat lain.
 */
export async function makeSlots(bucket: Bucket, prefix: string, count: number, ext: "webp" | "jpg"): Promise<UploadSlot[]> {
  const st = storageAdmin().from(bucket);
  const out: UploadSlot[] = [];
  for (let i = 0; i < count; i++) {
    const id = randomUUID();
    const path = `${prefix}/${id}.${ext}`;
    const thumbPath = `${prefix}/${id}_thumb.${ext}`;
    const a = await st.createSignedUploadUrl(path);
    const b = await st.createSignedUploadUrl(thumbPath);
    if (a.error || b.error) throw new Error("Gagal menyiapkan upload: " + (a.error ?? b.error)?.message);
    out.push({ bucket, path, token: a.data.token, thumbPath, thumbToken: b.data.token });
  }
  return out;
}

/** Hapus file dari Storage (error diabaikan, cukup dicatat). */
export async function removeFiles(bucket: Bucket, paths: (string | null | undefined)[]) {
  const list = paths.filter((p): p is string => !!p && !/^https?:\/\//.test(p));
  if (!list.length) return;
  const { error } = await storageAdmin().from(bucket).remove(list);
  if (error) console.error("[storage.remove]", bucket, error.message);
}

/** URL sementara untuk foto di bucket private (foto service). */
export async function signedUrls(bucket: Bucket, paths: string[], seconds = 3600): Promise<Record<string, string>> {
  if (!paths.length) return {};
  const { data, error } = await storageAdmin().from(bucket).createSignedUrls(paths, seconds);
  if (error) {
    console.error("[storage.sign]", error.message);
    return {};
  }
  const out: Record<string, string> = {};
  data.forEach((d) => {
    if (d.path && d.signedUrl) out[d.path] = d.signedUrl;
  });
  return out;
}

/** Validasi path kiriman browser: harus berada di bawah prefix yang diharapkan. */
export const under = (prefix: string, p: unknown): p is string =>
  typeof p === "string" && p.startsWith(prefix + "/") && !p.includes("..") && /^[\w\-/.]+$/.test(p);

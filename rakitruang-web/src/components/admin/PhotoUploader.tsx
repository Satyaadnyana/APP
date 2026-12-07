"use client";

import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { adminAttach, adminUploadSlots, type UploadKind } from "@/lib/actions/uploads";
import { compressPair, uploadPair } from "@/lib/image";

/**
 * Pilih foto → kompres di browser (WebP 1600 px + thumbnail 600 px) →
 * upload langsung ke Supabase Storage → catat di database → muat ulang halaman.
 */
export function PhotoUploader({ kind, ownerId, multiple = false, max = 12, className, children }: {
  kind: UploadKind; ownerId: string; multiple?: boolean; max?: number; className?: string; children: ReactNode;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  const onChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []).slice(0, multiple ? max : 1);
    e.target.value = "";
    if (!files.length) return;
    setError("");
    try {
      setBusy("Mengompres…");
      const pairs = [];
      for (const f of files) pairs.push(await compressPair(f));
      const slots = await adminUploadSlots(kind, ownerId, pairs.length, pairs[0].full.ext as "webp" | "jpg");
      if (!slots.ok) throw new Error(slots.error);
      const up = [];
      for (let i = 0; i < pairs.length; i++) {
        setBusy(`Upload ${i + 1}/${pairs.length}…`);
        up.push(await uploadPair(slots.slots[i], pairs[i]));
      }
      setBusy("Menyimpan…");
      const res = await adminAttach(kind, ownerId, up);
      if (!res.ok) throw new Error(res.error);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload gagal.");
    } finally {
      setBusy("");
    }
  };

  return (
    <div className="flex flex-col gap-1">
      <label className={`relative ${busy ? "pointer-events-none opacity-70" : "cursor-pointer"} ${className ?? ""}`} aria-busy={!!busy}>
        {busy ? <span className="text-xs font-bold">{busy}</span> : children}
        <input type="file" accept="image/*" multiple={multiple} onChange={onChange} disabled={!!busy} className="absolute h-px w-px overflow-hidden opacity-0" />
      </label>
      {error && <span role="alert" className="text-xs font-semibold text-danger">{error}</span>}
    </div>
  );
}

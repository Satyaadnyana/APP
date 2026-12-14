"use client";

import { useEffect, useRef, useState } from "react";
import type { Crop } from "@/lib/image";

const RATIOS: { label: string; r: number | null }[] = [
  { label: "Bebas", r: null },
  { label: "1:1", r: 1 },
  { label: "4:3", r: 4 / 3 },
  { label: "3:4", r: 3 / 4 },
  { label: "16:9", r: 16 / 9 },
  { label: "4:5", r: 4 / 5 },
];
const MIN = 0.05; // ukuran potong minimum (5% sisi foto)
type Handle = "move" | "nw" | "ne" | "sw" | "se";

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/** Area potong terbesar dengan rasio r (lebar:tinggi piksel), di tengah foto. */
function fitRatio(r: number | null, imgRatio: number): Crop {
  if (!r) return { x: 0, y: 0, w: 1, h: 1 };
  const k = r / imgRatio; // rasio dalam pecahan: w / h
  const w = k >= 1 ? 1 : k;
  const h = k >= 1 ? 1 / k : 1;
  return { x: (1 - w) / 2, y: (1 - h) / 2, w, h };
}

/**
 * Jendela potong foto sebelum upload. Geser kotak untuk memindah,
 * tarik sudut untuk mengubah ukuran, atau pilih rasio.
 */
export function ImageCropper({ file, index, total, onDone, onCancel }: {
  file: File; index: number; total: number;
  onDone: (crop: Crop | null) => void; onCancel: () => void;
}) {
  const [url, setUrl] = useState("");
  const [imgRatio, setImgRatio] = useState(1);
  const [ratio, setRatio] = useState<number | null>(null);
  const [crop, setCrop] = useState<Crop>({ x: 0, y: 0, w: 1, h: 1 });
  const [failed, setFailed] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const drag = useRef<{ h: Handle; px: number; py: number; start: Crop } | null>(null);

  // Komponen di-key per foto oleh pemanggil, jadi state otomatis mulai dari awal.
  useEffect(() => {
    const reader = new FileReader();
    reader.onload = () => setUrl(String(reader.result));
    reader.onerror = () => setFailed(true);
    reader.readAsDataURL(file);
    return () => reader.abort();
  }, [file]);

  const pickRatio = (r: number | null) => {
    setRatio(r);
    setCrop(fitRatio(r, imgRatio));
  };

  const down = (e: React.PointerEvent, h: Handle) => {
    e.preventDefault();
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    drag.current = { h, px: e.clientX, py: e.clientY, start: crop };
  };

  const move = (e: React.PointerEvent) => {
    const d = drag.current;
    const el = box.current;
    if (!d || !el) return;
    const rect = el.getBoundingClientRect();
    const dx = (e.clientX - d.px) / rect.width;
    const dy = (e.clientY - d.py) / rect.height;
    const s = d.start;
    if (d.h === "move") {
      setCrop({ ...s, x: clamp(s.x + dx, 0, 1 - s.w), y: clamp(s.y + dy, 0, 1 - s.h) });
      return;
    }
    // Sudut yang tidak ditarik tetap diam (anchor).
    const west = d.h === "nw" || d.h === "sw";
    const north = d.h === "nw" || d.h === "ne";
    const ax = west ? s.x + s.w : s.x;
    const ay = north ? s.y + s.h : s.y;
    const maxW = west ? ax : 1 - ax;
    const maxH = north ? ay : 1 - ay;
    let w = clamp((west ? -1 : 1) * (dx) + s.w, MIN, maxW);
    let h = clamp((north ? -1 : 1) * (dy) + s.h, MIN, maxH);
    if (ratio) {
      const k = ratio / imgRatio;
      // Ikuti sisi yang berubah paling banyak, lalu jaga tetap di dalam foto.
      if (Math.abs(w - s.w) >= Math.abs(h - s.h)) h = w / k;
      else w = h * k;
      if (h > maxH) { h = maxH; w = h * k; }
      if (w > maxW) { w = maxW; h = w / k; }
      if (w < MIN) { w = MIN; h = w / k; }
      if (h < MIN) { h = MIN; w = h * k; }
    }
    setCrop({ x: west ? ax - w : ax, y: north ? ay - h : ay, w, h });
  };

  const up = () => { drag.current = null; };

  const full = crop.x <= 0.001 && crop.y <= 0.001 && crop.w >= 0.999 && crop.h >= 0.999;
  const pct = (v: number) => `${v * 100}%`;
  const corners: { h: Handle; cls: string }[] = [
    { h: "nw", cls: "-left-2 -top-2 cursor-nwse-resize" },
    { h: "ne", cls: "-right-2 -top-2 cursor-nesw-resize" },
    { h: "sw", cls: "-bottom-2 -left-2 cursor-nesw-resize" },
    { h: "se", cls: "-bottom-2 -right-2 cursor-nwse-resize" },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[rgba(20,18,16,.82)] p-4" role="dialog" aria-modal aria-label="Potong foto">
      <div className="flex max-h-full w-full max-w-[880px] flex-col gap-4 overflow-auto rounded-[18px] bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-base font-bold text-adm-ink">Potong foto {total > 1 ? `${index + 1}/${total}` : ""}</span>
          <div className="flex flex-wrap gap-1.5">
            {RATIOS.map((r) => (
              <button key={r.label} type="button" onClick={() => pickRatio(r.r)}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold ${ratio === r.r ? "bg-adm-ink text-adm-bg" : "bg-adm-bg text-adm-ink hover:bg-[#ebe5dc]"}`}>
                {r.label}
              </button>
            ))}
          </div>
        </div>

        <p className="-mt-2 text-[13px] text-muted-2">Geser kotak atau tarik sudutnya, lalu klik <b className="text-adm-ink">Simpan</b>.</p>

        <div className="flex justify-center rounded-xl bg-[#1c1b19] p-3">
          {failed ? (
            <p className="p-8 text-center text-sm text-[#E7DCCD]">Pratinjau foto ini tidak bisa ditampilkan (mis. HEIC). Foto akan diupload utuh.</p>
          ) : (
            <div ref={box} className="relative inline-block touch-none select-none" onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
              {url && (
                <img src={url} alt="" draggable={false} className="block max-h-[60vh] max-w-full"
                  onLoad={(e) => setImgRatio(e.currentTarget.naturalWidth / e.currentTarget.naturalHeight || 1)}
                  onError={() => setFailed(true)} />
              )}
              {/* Penggelap hanya di area foto (dipotong oleh overflow-hidden), bukan seluruh layar */}
              <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
                <div className="absolute shadow-[0_0_0_9999px_rgba(0,0,0,.55)]"
                  style={{ left: pct(crop.x), top: pct(crop.y), width: pct(crop.w), height: pct(crop.h) }} />
              </div>
              <div className="absolute cursor-move border-2 border-white"
                style={{ left: pct(crop.x), top: pct(crop.y), width: pct(crop.w), height: pct(crop.h) }}
                onPointerDown={(e) => down(e, "move")}>
                <div aria-hidden className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3">
                  {Array.from({ length: 9 }).map((_, i) => <span key={i} className="border border-[rgba(255,255,255,.25)]" />)}
                </div>
                {corners.map((c) => (
                  <span key={c.h} onPointerDown={(e) => down(e, c.h)} className={`absolute size-4 rounded-sm border-2 border-adm-ink bg-white ${c.cls}`} />
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <button type="button" onClick={onCancel} className="rounded-full px-4 py-2.5 text-sm font-bold text-muted-2 hover:bg-adm-bg hover:text-adm-ink">Batal</button>
          <div className="flex flex-wrap gap-2">
            {!failed && !full && (
              <button type="button" onClick={() => pickRatio(null)} className="a-chip">Reset</button>
            )}
            <button type="button" onClick={() => onDone(failed || full ? null : crop)} className="a-btn">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
              {index + 1 < total ? "Simpan & lanjut" : "Simpan & upload"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

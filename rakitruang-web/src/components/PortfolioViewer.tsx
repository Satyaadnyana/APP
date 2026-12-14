"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type Page = { url: string; thumb: string; alt: string };

const pad = (n: number) => String(n).padStart(2, "0");

function Chevron({ dir }: { dir: "l" | "r" }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={dir === "l" ? "M15 5l-7 7 7 7" : "M9 5l7 7-7 7"} />
    </svg>
  );
}

/** Geser per halaman: scroll-snap (swipe di HP), tombol panah, keyboard, thumbnail. */
function useTrack(count: number) {
  const ref = useRef<HTMLDivElement>(null);
  const [idx, setIdx] = useState(0);

  const goTo = useCallback((i: number, smooth = true) => {
    const el = ref.current;
    const n = Math.max(0, Math.min(count - 1, i));
    const child = el?.children[n] as HTMLElement | undefined;
    if (!el || !child) return;
    el.scrollTo({ left: child.offsetLeft - (el.clientWidth - child.offsetWidth) / 2, behavior: smooth ? "smooth" : "auto" });
  }, [count]);

  const onScroll = () => {
    const el = ref.current;
    if (!el) return;
    const center = el.scrollLeft + el.clientWidth / 2;
    let best = 0, dist = Infinity;
    Array.from(el.children).forEach((c, i) => {
      const h = c as HTMLElement;
      const d = Math.abs(h.offsetLeft + h.offsetWidth / 2 - center);
      if (d < dist) { dist = d; best = i; }
    });
    setIdx(best);
  };

  return { ref, idx, goTo, onScroll };
}

export function PortfolioViewer({ pages, title }: { pages: Page[]; title: string }) {
  const n = pages.length;
  const { ref: mainRef, idx: mainIdx, goTo: mainGo, onScroll: mainScroll } = useTrack(n);
  const { ref: fullRef, idx: fullIdx, goTo: fullGo, onScroll: fullScroll } = useTrack(n);
  const [ratio, setRatio] = useState(1.414);
  const [open, setOpen] = useState(false);
  const thumbs = useRef<HTMLDivElement>(null);

  // Thumbnail aktif selalu terlihat (geser deretan thumbnail saja, bukan halaman web)
  useEffect(() => {
    const box = thumbs.current;
    const t = box?.children[mainIdx] as HTMLElement | undefined;
    if (!box || !t) return;
    box.scrollTo({ left: t.offsetLeft - (box.clientWidth - t.offsetWidth) / 2, behavior: "smooth" });
  }, [mainIdx]);

  // Layar penuh: buka di halaman yang sama, kunci scroll body, Esc / panah
  useEffect(() => {
    if (!open) return;
    fullGo(mainIdx, false);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { setOpen(false); mainGo(fullIdx, false); }
      if (e.key === "ArrowRight") fullGo(fullIdx + 1);
      if (e.key === "ArrowLeft") fullGo(fullIdx - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => { document.body.style.overflow = prev; window.removeEventListener("keydown", onKey); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, fullIdx]);

  const close = () => { setOpen(false); mainGo(fullIdx, false); };

  const onKey = (e: React.KeyboardEvent) => {
    if (open) return; // layar penuh punya tombol keyboard sendiri
    if (e.key === "ArrowRight") { e.preventDefault(); mainGo(mainIdx + 1); }
    if (e.key === "ArrowLeft") { e.preventDefault(); mainGo(mainIdx - 1); }
  };

  const arrow = "inline-flex size-12 items-center justify-center rounded-full border border-[rgba(243,237,228,.25)] bg-[rgba(251,248,243,.06)] text-cream backdrop-blur transition hover:bg-cream hover:text-ink disabled:pointer-events-none disabled:opacity-30";

  return (
    <div className="flex flex-col gap-6" role="region" aria-roledescription="carousel" aria-label={title} tabIndex={0} onKeyDown={onKey}>
      {/* Halaman */}
      <div className="relative">
        <div ref={mainRef} onScroll={mainScroll}
          className="no-scrollbar relative flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-smooth px-[5%] py-2 sm:gap-6 lg:px-[12%]">
          {pages.map((p, i) => (
            <button key={p.url} type="button" onClick={() => (i === mainIdx ? setOpen(true) : mainGo(i))}
              aria-label={i === mainIdx ? `Buka ${p.alt} layar penuh` : `Ke ${p.alt}`}
              className={`group relative flex-none snap-center overflow-hidden rounded-[18px] bg-[#35302C] shadow-[0_30px_70px_rgba(0,0,0,.45)] transition duration-500 sm:rounded-[22px] ${i === mainIdx ? "scale-100 opacity-100" : "scale-[.94] opacity-40"}`}
              style={{ aspectRatio: String(ratio), width: `min(100%, ${Math.round(72 * ratio)}svh)` }}>
              <img src={p.url} alt={p.alt} draggable={false} loading={i < 2 ? "eager" : "lazy"} decoding="async"
                onLoad={i === 0 ? (e) => setRatio(e.currentTarget.naturalWidth / e.currentTarget.naturalHeight || 1.414) : undefined}
                className="absolute inset-0 h-full w-full select-none object-cover" />
              {i === mainIdx && (
                <span className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-full bg-[rgba(31,28,26,.7)] px-3 py-1.5 text-xs font-semibold text-cream opacity-0 backdrop-blur transition group-hover:opacity-100">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" /></svg>
                  Layar penuh
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Kontrol */}
      <div className="mx-auto flex w-full max-w-[1280px] flex-col gap-5 px-[5%]">
        <div className="flex items-center gap-5">
          <span className="font-serif text-[clamp(26px,3vw,36px)] font-medium tabular-nums text-cream">
            {pad(mainIdx + 1)}<span className="text-[#8E887D]"> / {pad(n)}</span>
          </span>
          <div className="h-px flex-1 overflow-hidden bg-[rgba(243,237,228,.16)]">
            <div className="h-full bg-accent transition-[width] duration-500" style={{ width: `${((mainIdx + 1) / n) * 100}%` }} />
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={() => mainGo(mainIdx - 1)} disabled={mainIdx === 0} className={arrow} aria-label="Halaman sebelumnya"><Chevron dir="l" /></button>
            <button type="button" onClick={() => mainGo(mainIdx + 1)} disabled={mainIdx === n - 1} className={arrow} aria-label="Halaman berikutnya"><Chevron dir="r" /></button>
          </div>
        </div>

        <div ref={thumbs} className="no-scrollbar relative flex gap-2.5 overflow-x-auto pb-1">
          {pages.map((p, i) => (
            <button key={p.thumb} type="button" onClick={() => mainGo(i)} aria-label={`Ke ${p.alt}`} aria-current={i === mainIdx}
              className={`relative flex-[0_0_96px] overflow-hidden rounded-[10px] border-2 transition sm:flex-[0_0_120px] ${i === mainIdx ? "border-accent opacity-100" : "border-transparent opacity-45 hover:opacity-80"}`}
              style={{ aspectRatio: String(ratio) }}>
              <img src={p.thumb} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
            </button>
          ))}
        </div>
      </div>

      {/* Layar penuh */}
      {open && (
        <div className="fixed inset-0 z-50 flex flex-col bg-[#141210]" role="dialog" aria-modal aria-label={`${title} — layar penuh`}>
          <div className="flex items-center justify-between gap-4 px-5 py-4 text-cream" style={{ paddingTop: "calc(env(safe-area-inset-top) + 1rem)" }}>
            <span className="truncate text-sm font-semibold tracking-[0.14em] text-[#CFC5B8]">{title.toUpperCase()}</span>
            <div className="flex items-center gap-4">
              <span className="text-sm tabular-nums text-[#CFC5B8]">{pad(fullIdx + 1)} / {pad(n)}</span>
              <button type="button" onClick={close} aria-label="Tutup" className="inline-flex size-10 items-center justify-center rounded-full bg-[rgba(251,248,243,.1)] hover:bg-[rgba(251,248,243,.2)]">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6L6 18" /></svg>
              </button>
            </div>
          </div>
          <div ref={fullRef} onScroll={fullScroll} className="no-scrollbar relative flex flex-1 snap-x snap-mandatory overflow-x-auto">
            {pages.map((p) => (
              <div key={p.url} className="flex flex-[0_0_100%] snap-center items-center justify-center p-3 sm:p-8">
                <img src={p.url} alt={p.alt} loading="lazy" className="max-h-full max-w-full select-none rounded-lg object-contain shadow-2xl" />
              </div>
            ))}
          </div>
          <div className="flex items-center justify-center gap-3 py-4" style={{ paddingBottom: "calc(env(safe-area-inset-bottom) + 1rem)" }}>
            <button type="button" onClick={() => fullGo(fullIdx - 1)} disabled={fullIdx === 0} className={arrow} aria-label="Halaman sebelumnya"><Chevron dir="l" /></button>
            <button type="button" onClick={() => fullGo(fullIdx + 1)} disabled={fullIdx === n - 1} className={arrow} aria-label="Halaman berikutnya"><Chevron dir="r" /></button>
          </div>
        </div>
      )}
    </div>
  );
}

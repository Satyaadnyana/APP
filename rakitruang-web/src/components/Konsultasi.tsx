"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createConsultation } from "@/lib/actions/public";
import { billableQty, billableSides, methodLabel, normPhone, num, phoneOk, rp, waLink } from "@/lib/format";
import type { Catalog, Model, ModelPhoto } from "@/lib/queries";
import { Img, WaIcon } from "./site";

type Path = "room" | "item" | null;
type Row = { p: string; l: string; t: string; on: boolean };
type Props = {
  catalog: Catalog;
  whatsapp: string;
  minMeter: number;
  imgRoom: string;
  imgItem: string;
};

// Kartu terakhir di langkah Model: selalu ada, supaya bisa lanjut walau belum ada model yang cocok.
const CUSTOM_KEY = "custom";

const card = (on: boolean) =>
  `pick flex flex-col gap-2 rounded-2xl p-3 pb-4 text-left text-ink ${on ? "border-2 border-wood-dark bg-[#FBF6EF]" : "border-[1.5px] border-line bg-white"}`;

export default function Konsultasi({ catalog, whatsapp, minMeter, imgRoom, imgItem }: Props) {
  const { rooms, items, materials, models: allModels, prices } = catalog;
  const [step, setStep] = useState(0);
  // Riwayat langkah ikut tombol Back browser/HP: tiap maju = satu entri history.
  // hist[i] = langkah di entri ke-i milik wizard, pos = entri yang sedang aktif.
  const hist = useRef<number[]>([0]);
  const pos = useRef(0);
  useEffect(() => {
    window.history.replaceState({ ...window.history.state, rrIdx: 0 }, "");
    const onPop = (e: PopStateEvent) => {
      const i = (e.state as { rrIdx?: unknown } | null)?.rrIdx;
      if (typeof i !== "number" || i >= hist.current.length) return;
      pos.current = i;
      setStep(hist.current[i]);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  const goStep = (n: number) => {
    const cur = hist.current[pos.current] ?? 0;
    if (n === cur) return;
    if (n > cur) {
      hist.current = [...hist.current.slice(0, pos.current + 1), n];
      pos.current += 1;
      window.history.pushState({ ...window.history.state, rrIdx: pos.current }, "");
      setStep(n);
      return;
    }
    // Mundur: kembali ke entri history sebelumnya (bukan menambah entri baru)
    let j = pos.current;
    while (j > 0 && hist.current[j - 1] >= n) j--;
    hist.current[j] = n;
    if (j === pos.current) setStep(n);
    else window.history.go(j - pos.current); // popstate → setStep(hist[j])
  };
  const [path, setPath] = useState<Path>(null);
  const [target, setTarget] = useState<string | null>(null);
  const [model, setModel] = useState<string | null>(null); // id model, atau CUSTOM_KEY
  const [mat, setMat] = useState<string | null>(null);
  const [rows, setRows] = useState<Record<string, Row>>({});
  // Satuan input ukuran. rows disimpan dalam satuan ini; toCm() mengubahnya ke cm.
  const [unit, setUnit] = useState<"cm" | "m">("cm");
  const toCm = (v: string | undefined) => {
    const n = parseFloat(String(v ?? "").replace(",", "."));
    return Number.isFinite(n) ? Math.round(unit === "m" ? n * 100 : n) : NaN;
  };
  const fromCm = (cm: number) => (unit === "m" ? String(Math.round(cm) / 100) : String(cm));
  const [note, setNote] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [slide, setSlide] = useState(0);
  const [lb, setLb] = useState(-1);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState<{ code: string; href: string } | null>(null);
  const slider = useRef<HTMLDivElement>(null);
  const lbRef = useRef<HTMLDivElement>(null);
  const top = useRef<HTMLDivElement>(null);

  const isRoom = path === "room";
  const itemById = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);
  const room = isRoom && target ? rooms.find((r) => r.id === target) ?? null : null;
  const item = !isRoom && target ? itemById.get(target) ?? null : null;
  const targetName = room?.name ?? item?.name ?? "";
  const targetImg = room?.img ?? item?.img ?? "";
  const itemIds = room ? room.items : item ? [item.id] : [];
  const material = materials.find((m) => m.id === mat) ?? null;

  // Pindah langkah → gulir ke atas formulir (penting di HP)
  useEffect(() => {
    top.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [step]);

  // ---- model: hanya model yang diisi admin (aktif & cocok), lalu kartu "Desain custom"
  const photosFor = (m: Model): ModelPhoto[] =>
    isRoom ? m.photos : m.photos.slice().sort((a, b) => Number(b.item === target) - Number(a.item === target));
  const real = !target ? [] : allModels.filter((m) => (isRoom ? m.roomId === target : m.items.includes(target)));
  const modelCards: { key: string; name: string; style: string | null; photos: ModelPhoto[]; model: Model | null }[] = [
    ...real.map((m) => ({ key: m.id, name: m.name, style: m.style, photos: photosFor(m), model: m })),
    { key: CUSTOM_KEY, name: "Desain custom", style: "Sesuai referensimu", photos: [], model: null },
  ];
  const selCard = modelCards.find((c) => c.key === model) ?? null;
  const selModel = selCard?.model ?? null;

  const initRows = (ids: string[], m?: Model | null): Record<string, Row> => {
    const r: Record<string, Row> = {};
    ids.forEach((id) => {
      const it = itemById.get(id);
      if (!it) return;
      const md = m?.dims[id];
      const d = [md?.[0] ?? it.d[0], md?.[1] ?? it.d[1], md?.[2] ?? it.d[2]];
      r[id] = { p: fromCm(d[0]), l: fromCm(d[1]), t: fromCm(d[2]), on: rows[id]?.on ?? true };
    });
    return r;
  };

  // ---- harga
  const calc = (id: string) => {
    const it = itemById.get(id)!;
    const r = rows[id] ?? { p: "", l: "", t: "", on: true };
    const dim = [toCm(r.p), toCm(r.l), toCm(r.t)] as const;
    const q = billableQty(it.method, dim[0], dim[1], dim[2], minMeter);
    const sides = it.method === "per_unit" ? null : billableSides(dim[0], dim[1], dim[2], minMeter);
    const cell = mat ? prices[`${id}:${mat}`] : undefined;
    const unit = cell ? cell.unit : null;
    const sub = q !== null && unit !== null ? Math.round(q * unit) : null;
    return { it, r, q, sides, cell, unit, sub, on: r.on !== false };
  };
  const calcs = itemIds.filter((id) => itemById.has(id)).map(calc);
  const included = calcs.filter((c) => c.on);
  const priced = included.filter((c) => c.sub !== null);
  const total = priced.reduce((a, c) => a + (c.sub ?? 0), 0);
  const missingSize = included.some((c) => c.q === null);
  const nonePriced = included.length > 0 && included.every((c) => c.unit === null);
  const totalText = !material
    ? "—"
    : !included.length
      ? "Pilih item"
      : missingSize
        ? "Lengkapi ukuran"
        : nonePriced
          ? "Menyusul"
          : priced.length === included.length
            ? "± " + rp(total)
            : "± " + rp(total) + " + menyusul";
  const totalNote = !material ? "" : nonePriced ? `Harga ${material.name} akan dikirim admin` : `${included.length} item · ${material.name}`;

  // ---- slide foto di "Pilihanmu"
  const slides: ModelPhoto[] = selCard && selCard.photos.length ? selCard.photos : targetImg ? [{ url: targetImg, thumb: targetImg, alt: targetName, item: null }] : [];
  const n = slides.length;
  const slideIdx = Math.min(slide, Math.max(0, n - 1));
  const goSlide = (i: number, el: HTMLDivElement | null, smooth = true) => el?.scrollTo({ left: i * el.clientWidth, behavior: smooth ? "smooth" : "auto" });
  const openLb = (i: number) => {
    setLb(i);
    setTimeout(() => goSlide(i, lbRef.current, false), 30);
  };
  const closeLb = () => {
    const i = lb;
    setLb(-1);
    setSlide(i);
    setTimeout(() => goSlide(i, slider.current, false), 30);
  };
  useEffect(() => {
    if (lb < 0) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeLb();
      if (e.key === "ArrowRight") { const i = (lb + 1) % n; setLb(i); goSlide(i, lbRef.current); }
      if (e.key === "ArrowLeft") { const i = (lb - 1 + n) % n; setLb(i); goSlide(i, lbRef.current); }
    };
    window.addEventListener("keydown", onKey);
    document.body.classList.add("overflow-hidden");
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.classList.remove("overflow-hidden");
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lb, n]);

  // ---- aksi
  const pickPath = (p: Path) => {
    setPath(p); setTarget(null); setModel(null); setRows({}); goStep(1);
  };
  const pickTarget = (id: string) => {
    setTarget(id); setModel(null); setSlide(0);
    const ids = isRoom ? rooms.find((r) => r.id === id)?.items ?? [] : [id];
    const r: Record<string, Row> = {};
    ids.forEach((x) => { const it = itemById.get(x); if (it) r[x] = { p: fromCm(it.d[0]), l: fromCm(it.d[1]), t: fromCm(it.d[2]), on: true }; });
    setRows(r);
  };
  const pickModel = (key: string, m: Model | null) => {
    setModel(key); setSlide(0);
    if (m) setRows(initRows(itemIds, m));
    goSlide(0, slider.current, false);
  };
  const switchUnit = (u: "cm" | "m") => {
    if (u === unit) return;
    const conv = (v: string) => {
      const n = parseFloat(String(v).replace(",", "."));
      if (!Number.isFinite(n)) return v;
      return u === "m" ? String(Math.round(n) / 100) : String(Math.round(n * 100));
    };
    setRows((s) => Object.fromEntries(Object.entries(s).map(([k, r]) => [k, { ...r, p: conv(r.p), l: conv(r.l), t: conv(r.t) }])));
    setUnit(u);
  };
  const setRow = (id: string, k: keyof Row, v: string | boolean) => setRows((s) => ({ ...s, [id]: { ...s[id], [k]: v } }));
  const reset = () => {
    goStep(0); setPath(null); setTarget(null); setModel(null); setMat(null); setRows({}); setNote(""); setSlide(0); setLb(-1); setError(""); setSent(null);
  };

  const phoneNorm = normPhone(phone);
  const phoneBad = phone.trim() !== "" && !phoneOk(phoneNorm);

  const waMessage = (code: string | null) => {
    const lines = included.map((c) => `  - ${c.it.name} (${toCm(c.r.p)}×${toCm(c.r.l)}×${toCm(c.r.t)} cm): ${c.sub === null ? "menyusul" : rp(c.sub)}`);
    return [
      "Halo Admin Rakit Ruang, saya mau konsultasi desain:",
      ...(code ? [`• Kode: ${code}`] : []),
      `• Jenis: ${isRoom ? "Per Ruangan" : "Per Item"}`,
      `• ${isRoom ? "Ruangan" : "Item"}: ${targetName || "-"}`,
      `• Model: ${selCard?.name ?? "-"}`,
      `• Bahan: ${material?.name ?? "-"}`,
      "• Rincian:", ...lines,
      `• Estimasi total: ${totalText}`,
      `• Catatan: ${note.trim() || "-"}`,
      ...(name.trim() ? [`• Nama: ${name.trim()}`] : []),
    ].join("\n");
  };

  const submit = async () => {
    if (!mat || sending) return;
    if (phoneBad) { setError("Nomor WhatsApp belum valid, atau kosongkan saja."); return; }
    setSending(true); setError("");
    const res = await createConsultation({
      mode: isRoom ? "per_ruangan" : "per_item",
      roomId: isRoom ? target : null,
      itemId: isRoom ? null : target,
      modelId: selModel?.id ?? null,
      modelName: selCard?.name ?? null,
      materialId: mat,
      rows: itemIds.map((id) => ({ itemId: id, p: toCm(rows[id]?.p), l: toCm(rows[id]?.l), t: toCm(rows[id]?.t), on: rows[id]?.on !== false })),
      note, name, phone,
      website: (document.getElementById("rr-website") as HTMLInputElement | null)?.value ?? "",
    }).catch(() => ({ ok: false as const, error: "Koneksi terputus. Coba lagi." }));
    setSending(false);
    if (!res.ok) { setError(res.error); return; }
    const href = whatsapp ? waLink(whatsapp, waMessage(res.code)) : "";
    setSent({ code: res.code, href });
    if (href) window.location.assign(href);
  };

  // ---- teks jalur custom
  const ctxName = targetName;
  const CUSTOM: [string, string][] = [
    ["Sudah punya desain sendiri, atau kebutuhanmu di luar daftar?", "Kirim foto referensi, denah, atau ukuran ruanganmu. Admin bantu buatkan desain custom dan estimasinya."],
    [isRoom ? "Ruangan yang kamu cari tidak ada?" : "Furnitur yang kamu cari tidak ada?", "Ceritakan kebutuhanmu, misalnya mushola, rak bawah tangga, atau partisi. Tim kami tetap bisa mengerjakannya."],
    [`Belum ada model ${ctxName} yang cocok?`, "Kirim foto referensi dari Pinterest atau Instagram. Admin bantu sesuaikan desain dan hitung estimasinya."],
  ];
  const custom = CUSTOM[Math.min(step, 2)];
  const customMsg = [
    "Halo Admin Rakit Ruang, saya mau konsultasi desain custom.",
    `• Jenis: ${path ? (isRoom ? "Per Ruangan" : "Per Item") : "-"}`,
    `• ${isRoom ? "Ruangan" : "Item"} yang dilihat: ${ctxName || "-"}`,
    "• Kebutuhan saya: ",
    "Saya akan kirim foto referensi / ukuran ruangan.",
  ].join("\n");
  const customBox = (
    <div className="flex flex-wrap items-center justify-between gap-5 rounded-[20px] bg-ink px-7 py-6 text-cream">
      <div className="flex max-w-[580px] flex-col gap-1.5">
        <span className="text-lg font-extrabold">{custom[0]}</span>
        <span className="text-[15px] leading-normal text-[#CFC9BE]">{custom[1]}</span>
      </div>
      {whatsapp && (
        <a href={waLink(whatsapp, customMsg)} target="_blank" rel="noopener noreferrer" className="btn-wa">
          <WaIcon /> Chat admin via WhatsApp
        </a>
      )}
    </div>
  );

  const labels = ["Jalur", isRoom ? "Ruangan" : path === "item" ? "Item" : "Ruangan / Item", "Model", "Bahan", "Ukuran & Estimasi"];
  const done = [path, target, model, mat];

  const summary = [
    { k: "Jenis", v: path ? (isRoom ? "Per Ruangan" : "Per Item") : "Belum dipilih" },
    { k: isRoom ? "Ruangan" : "Item", v: targetName || "Belum dipilih" },
    { k: "Model", v: selCard?.name ?? "Belum dipilih" },
    { k: "Bahan", v: material?.name ?? "Belum dipilih" },
    { k: "Estimasi", v: step === 4 ? totalText : "—" },
  ];

  return (
    <>
      <div ref={top} className="scroll-mt-0 border-b border-line bg-white">
        <ol className="mx-auto flex max-w-[1240px] gap-2 overflow-x-auto px-[5%] py-4 no-scrollbar">
          {labels.map((label, i) => {
            const cur = i === step, ok = i < step;
            return (
              <li key={i} className="flex-[1_0_auto] sm:flex-[1_1_140px]">
                <button type="button" disabled={!(ok || cur)} onClick={() => goStep(i)}
                  className={`flex w-full items-center gap-2.5 whitespace-nowrap py-1.5 text-[15px] disabled:cursor-not-allowed ${cur ? "font-extrabold" : "font-semibold"} ${cur || ok ? "text-ink" : "text-[#8E887D]"}`}>
                  <span className={`inline-flex size-[30px] flex-none items-center justify-center rounded-full text-[13px] font-extrabold ${cur ? "bg-wood-dark text-white" : ok ? "bg-ink text-white" : "bg-[#F1EBE2] text-muted-2"}`}>
                    {ok ? "✓" : i + 1}
                  </span>
                  <span className={cur ? "" : "hidden sm:inline"}>{label}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>

      <main className="mx-auto flex max-w-[1240px] flex-wrap items-start gap-8 px-[5%] pb-16 pt-10">
        <section className="flex min-w-0 flex-[999_1_560px] flex-col gap-7">
          {/* STEP 0: JALUR */}
          {step === 0 && (
            <>
              <Heading title="Mau desain apa hari ini?" sub="Pilih satu ruangan lengkap, atau satu furnitur saja." />
              <div className="grid grid-cols-[repeat(auto-fit,minmax(min(260px,100%),1fr))] gap-5">
                {[
                  { p: "room" as const, title: "Per Ruangan", desc: "Satu ruang lengkap: semua furniturnya dihitung sekaligus, misalnya backdrop TV + credenza + lemari display.", img: imgRoom },
                  { p: "item" as const, title: "Per Item Interior", desc: "Hanya satu furnitur: lemari, kitchen set, meja rias, backdrop TV, dan lainnya.", img: imgItem },
                ].map((x) => (
                  <button key={x.p} type="button" onClick={() => pickPath(x.p)} className="pick flex flex-col overflow-hidden rounded-[20px] border-[1.5px] border-line bg-white p-0 text-left text-ink">
                    <Img src={x.img} alt={x.title} className="h-[200px] w-full" label="" />
                    <div className="flex flex-col gap-2 px-6 pb-[26px] pt-[22px]">
                      <span className="text-[22px] font-extrabold">{x.title}</span>
                      <span className="text-[15px] leading-normal text-body">{x.desc}</span>
                    </div>
                  </button>
                ))}
              </div>
              {customBox}
            </>
          )}

          {/* STEP 1: RUANG / ITEM */}
          {step === 1 && (
            <>
              <Heading
                title={isRoom ? "Pilih ruangan" : "Pilih item interior"}
                sub={isRoom ? "Tiap ruangan sudah berisi paket furnitur standar. Ukurannya bisa kamu ubah nanti." : "Pilih satu furnitur untuk melihat model yang tersedia."}
              />
              <div className="grid grid-cols-[repeat(auto-fill,minmax(min(190px,100%),1fr))] gap-4">
                {(isRoom
                  ? rooms.map((r) => ({ id: r.id, name: r.name, img: r.img, sub: r.items.map((x) => itemById.get(x)?.name).filter(Boolean).join(", ") || "Isi paket menyusul" }))
                  : items.map((i) => ({ id: i.id, name: i.name, img: i.img, sub: i.method === "per_unit" ? "Dihitung per unit" : "Dihitung per m²" }))
                ).map((t) => (
                  <button key={t.id} type="button" onClick={() => pickTarget(t.id)} className={card(target === t.id)}>
                    <Img src={t.img} className="h-[120px] w-full rounded-[10px]" />
                    <span className="text-base font-bold">{t.name}</span>
                    <span className="text-[13px] text-muted-2">{t.sub}</span>
                  </button>
                ))}
              </div>
              {customBox}
            </>
          )}

          {/* STEP 2: MODEL */}
          {step === 2 && (
            <>
              <Heading title={`Pilih model ${targetName}`} sub={real.length ? `${real.length} model hasil kerja kami. Punya referensi sendiri? Pilih Desain custom.` : "Model untuk pilihan ini segera hadir. Pilih Desain custom untuk lanjut."} />
              <div className="grid grid-cols-[repeat(auto-fill,minmax(min(200px,100%),1fr))] gap-4">
                {modelCards.map((m, i) => (
                  <button key={m.key} type="button" onClick={() => pickModel(m.key, m.model)} className={card(model === m.key)}>
                    <div className="relative">
                      <Img src={m.photos[0]?.thumb ?? ""} alt={m.photos[0]?.alt} className="aspect-[4/3] w-full rounded-[10px]" label={m.model ? undefined : ""} />
                      {model === m.key && <span className="absolute right-2 top-2 rounded-full bg-wood-dark px-2.5 py-1 text-xs font-bold text-white">Dipilih</span>}
                      {m.photos.length > 1 && <span className="absolute bottom-2 left-2 rounded-full bg-ink/80 px-2.5 py-1 text-xs font-bold text-white">{m.photos.length} foto</span>}
                    </div>
                    <span className="text-xs font-bold text-wood-dark">{m.model ? `MODEL ${String(i + 1).padStart(2, "0")}` : "CUSTOM"}</span>
                    <span className="text-base font-bold">{m.name}</span>
                    {m.style && m.style.toLowerCase() !== m.name.toLowerCase() && <span className="text-[13px] font-semibold text-muted-2">{m.style}</span>}
                    {m.model?.description && <span className="line-clamp-3 text-[13px] leading-normal text-muted-2">{m.model.description}</span>}
                  </button>
                ))}
              </div>
              {customBox}
            </>
          )}

          {/* STEP 3: BAHAN */}
          {step === 3 && (
            <>
              <Heading title="Pilih bahan" sub="Finishing standar: luar HPL, dalam PVC sheet. Harga per meter sudah termasuk desain, hardware, kirim & pasang." />
              <div className="grid grid-cols-[repeat(auto-fill,minmax(min(220px,100%),1fr))] gap-4">
                {materials.map((m, i) => {
                  const priceText = m.price !== null ? rp(m.price) + " / m" : m.fromPrice !== null ? "Mulai " + rp(m.fromPrice) + " / m" : "Harga menyusul";
                  return (
                    <button key={m.id} type="button" onClick={() => setMat(m.id)} className={card(mat === m.id) + " p-3.5 pb-[18px]"}>
                      <Img src={m.img} alt={`Contoh bahan ${m.name}`} className="aspect-square w-full rounded-[10px]" />
                      <span className="text-xs font-bold text-wood-dark">MATERIAL {String(i + 1).padStart(2, "0")}</span>
                      <span className="text-xl font-extrabold">{m.name}</span>
                      {m.desc && <span className="text-sm leading-normal text-body">{m.desc}</span>}
                      {m.fit && <span className="text-[13px] leading-normal text-muted-2">Cocok: {m.fit}</span>}
                      <span className={`mt-1 text-sm font-extrabold ${m.price === null && m.fromPrice === null ? "text-[#8E887D]" : "text-wood-deep"}`}>{priceText}</span>
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {/* STEP 4: UKURAN & ESTIMASI */}
          {step === 4 && (
            <>
              <Heading
                title="Ukuran & estimasi biaya"
                sub={isRoom ? "Ukuran awal diisi dari contoh proyek kami. Ubah sesuai ruanganmu, atau matikan item yang tidak perlu." : "Isi ukuran furnitur yang kamu mau. Angka awal adalah ukuran standar."}
              />
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-sm font-semibold text-body">Satuan ukuran</span>
                <div className="inline-flex rounded-full border border-line bg-white p-1" role="group" aria-label="Satuan ukuran">
                  {(["cm", "m"] as const).map((u) => (
                    <button key={u} type="button" onClick={() => switchUnit(u)} aria-pressed={unit === u}
                      className={`rounded-full px-5 py-2 text-sm font-bold transition ${unit === u ? "bg-ink text-cream" : "text-muted hover:text-ink"}`}>
                      {u === "cm" ? "Centimeter (cm)" : "Meter (m)"}
                    </button>
                  ))}
                </div>
              </div>
              {calcs.map((c) => {
                const id = c.it.id;
                const unitText =
                  c.unit === null
                    ? "harga menyusul"
                    : rp(c.unit) +
                      (c.cell?.source === "khusus"
                        ? ` (harga khusus ${c.it.name})`
                        : c.cell && c.cell.base > c.cell.unit
                          ? ` (${rp(c.cell.base)} − ${rp(c.cell.base - c.cell.unit)} tanpa lapisan dalam)`
                          : "");
                return (
                  <div key={id} className={`flex flex-col gap-4 rounded-[18px] border border-line bg-white p-5 ${c.on ? "" : "opacity-60"}`}>
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="flex items-center gap-3.5">
                        <Img src={c.it.img} className="size-16 flex-none rounded-[10px]" label="" />
                        <div className="flex flex-col gap-1">
                          <span className="text-lg font-extrabold">{c.it.name}</span>
                          <span className="text-[13px] text-muted-2">{methodLabel[c.it.method]} · {c.it.lining ? "Luar HPL, dalam PVC sheet" : "Luar HPL, tanpa lapisan dalam"}</span>
                        </div>
                      </div>
                      {isRoom && (
                        <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-semibold">
                          <input type="checkbox" checked={c.on} onChange={() => setRow(id, "on", !c.on)} className="size-5 accent-wood-dark" />
                          Ikut dihitung
                        </label>
                      )}
                    </div>
                    {c.on && (
                      <>
                        <div className="grid grid-cols-3 gap-3">
                          {([["p", `Panjang (${unit})`], ["l", `Lebar / dalam (${unit})`], ["t", `Tinggi (${unit})`]] as const).map(([k, l]) => (
                            <label key={k} className="flex flex-col gap-1.5 text-[13px] font-semibold">
                              <span className="min-h-[2lh] sm:min-h-0">{l}</span>
                              <input type="number" min={0} step={unit === "m" ? "0.01" : "1"} inputMode="decimal" value={c.r[k]} onChange={(e) => setRow(id, k, e.target.value)} className="field rounded-[10px] px-3" />
                            </label>
                          ))}
                        </div>
                        <div className="flex flex-wrap justify-between gap-3 rounded-[10px] bg-[#F8F5F0] px-3.5 py-3 text-sm">
                          <span className="text-body">{c.q === null ? "—" : c.sides ? `${num(c.sides[0])} m × ${num(c.sides[1])} m = ${num(c.q)} m²` : num(c.q) + " unit"} × {unitText}</span>
                          <span className="text-base font-extrabold">{c.sub === null ? (c.q === null ? "—" : "Menyusul") : rp(c.sub)}</span>
                        </div>
                      </>
                    )}
                  </div>
                );
              })}

              <div className="flex flex-col gap-2.5">
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-ink px-[22px] py-5 text-cream">
                  <div className="flex flex-col gap-0.5">
                    <span className="font-semibold">Estimasi total</span>
                    <span className="text-[13px] text-[#B8B2A7]">{totalNote}</span>
                  </div>
                  <span className="text-[28px] font-extrabold">{totalText}</span>
                </div>
                <span className="text-[13px] leading-normal text-muted-2">
                  Sudah termasuk desain, hardware, kirim &amp; pasang. Belum termasuk kaca &amp; aksesoris tambahan. Ukuran di bawah {num(minMeter)} m dihitung {num(minMeter)} m. Harga final setelah survey &amp; desain disetujui.
                </span>
              </div>

              <label className="lbl">Catatan untuk admin (opsional)
                <input type="text" value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000} placeholder="mis. ada kolom di sudut, mau warna putih doff" className="field bg-white" />
              </label>
              <div className="grid grid-cols-[repeat(auto-fit,minmax(min(240px,100%),1fr))] gap-3.5">
                <label className="lbl">Nama (opsional)
                  <input type="text" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={80} placeholder="mis. Budi Santoso" className="field bg-white" />
                </label>
                <label className="lbl">No. WhatsApp (opsional)
                  <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" inputMode="tel" placeholder="08xx xxxx xxxx" className={`field bg-white ${phoneBad ? "border-danger" : ""}`} />
                  <span className="text-xs font-medium text-muted-2">{phoneBad ? "Nomor belum valid" : "Supaya admin bisa menghubungimu bila chat terputus."}</span>
                </label>
              </div>
              <input id="rr-website" name="website" tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px] h-px w-px opacity-0" />

              <div className="flex flex-wrap items-center justify-between gap-5 rounded-[20px] bg-sand p-7">
                <div className="flex max-w-[520px] flex-col gap-1.5">
                  <span className="text-xl font-extrabold">{sent ? `Tersimpan dengan kode ${sent.code}` : "Harga sudah sesuai?"}</span>
                  <span className="text-[15px] leading-normal text-body">
                    {sent
                      ? sent.href ? "Kalau WhatsApp tidak terbuka otomatis, tekan tombol di samping." : "Admin akan menghubungimu. Simpan kode ini."
                      : "Lanjut ke admin untuk jadwal survey, pembayaran, dan detail lain. Semua pilihan dan ukuranmu otomatis ikut terkirim."}
                  </span>
                  {error && <span role="alert" className="rounded-[10px] bg-[#FBEDE7] px-3.5 py-2.5 text-sm font-semibold text-danger">{error}</span>}
                </div>
                {sent?.href ? (
                  <a href={sent.href} className="btn-wa px-[26px] py-4 text-base"><WaIcon size={20} /> Buka WhatsApp</a>
                ) : (
                  <button type="button" onClick={submit} disabled={sending || !included.length || missingSize || !!sent} className="btn-wa px-[26px] py-4 text-base">
                    <WaIcon size={20} /> {sending ? "Menyimpan…" : "Konsultasi via WhatsApp"}
                  </button>
                )}
              </div>
            </>
          )}

          <div className="flex justify-between gap-3 border-t border-line pt-6">
            <button type="button" onClick={() => goStep(Math.max(0, step - 1))} disabled={step === 0} className="btn-outline">← Kembali</button>
            {step > 0 && step < 4 && (
              <button type="button" onClick={() => goStep(Math.min(4, step + 1))} disabled={!done[step]} className="btn-dark">Lanjut →</button>
            )}
            {step === 4 && (
              <button type="button" onClick={reset} className="px-2 py-3.5 text-[15px] font-bold text-wood-deep">Ulangi dari awal</button>
            )}
          </div>
        </section>

        {/* PILIHANMU */}
        <aside className="card flex flex-[1_1_280px] flex-col gap-4 p-6 lg:sticky lg:top-6">
          <span className="text-[13px] font-bold tracking-[0.16em] text-wood-dark">PILIHANMU</span>
          {n > 0 && (
            <div className="flex flex-col gap-2.5">
              <div className="relative">
                <div ref={slider} className="flex snap-x snap-mandatory overflow-x-auto rounded-xl no-scrollbar"
                  onScroll={(e) => { const el = e.currentTarget; const i = Math.round(el.scrollLeft / Math.max(1, el.clientWidth)); if (i !== slide) setSlide(i); }}>
                  {slides.map((s, i) => (
                    <button key={i} type="button" onClick={() => openLb(i)} aria-label={`Perbesar foto ${i + 1}`} className="flex-[0_0_100%] cursor-zoom-in snap-start border-0 bg-transparent p-0">
                      <img src={s.thumb || s.url} alt={s.alt} className="block aspect-[4/3] w-full object-cover" />
                    </button>
                  ))}
                </div>
                <span className="pointer-events-none absolute right-2 top-2 rounded-full bg-ink/80 px-2.5 py-1 text-xs font-bold text-white">🔍 {slideIdx + 1} / {n}</span>
                {n > 1 && (
                  <>
                    <SlideBtn dir="prev" onClick={() => { const i = (slideIdx - 1 + n) % n; setSlide(i); goSlide(i, slider.current); }} />
                    <SlideBtn dir="next" onClick={() => { const i = (slideIdx + 1) % n; setSlide(i); goSlide(i, slider.current); }} />
                  </>
                )}
              </div>
              <div className="flex items-center justify-between gap-2.5">
                <span className="text-xs text-muted-2">{selCard?.photos.length ? `${selCard.name} · ketuk foto untuk perbesar` : targetName}</span>
                {n > 1 && (
                  <div className="flex items-center gap-1.5">
                    {slides.map((_, i) => (
                      <button key={i} type="button" aria-label={`Ke foto ${i + 1}`} onClick={() => { setSlide(i); goSlide(i, slider.current); }}
                        className={`h-2 rounded-full border-0 p-0 transition-all ${i === slideIdx ? "w-[22px] bg-wood-dark" : "w-2 bg-adm-field"}`} />
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
          {selModel?.description && (
            <p className="whitespace-pre-line rounded-xl bg-[#F8F5F0] px-3.5 py-3 text-sm leading-relaxed text-body">{selModel.description}</p>
          )}
          {summary.map((r) => (
            <div key={r.k} className="flex flex-col gap-1 border-b border-[#F1EBE2] pb-3.5">
              <span className="text-[13px] text-muted-2">{r.k}</span>
              <span className="text-base font-bold">{r.v}</span>
            </div>
          ))}
          <span className="text-[13px] leading-normal text-muted-2">Tidak perlu login. Data hanya dikirim saat kamu menekan tombol WhatsApp.</span>
        </aside>
      </main>

      {/* LIGHTBOX */}
      {lb >= 0 && n > 0 && (
        <div role="dialog" aria-modal="true" aria-label={`Foto ${selCard?.name ?? targetName}`} className="fixed inset-0 z-50 flex flex-col bg-[#141311F2] text-cream">
          <div className="flex items-center justify-between gap-4 px-[4%] py-4" style={{ paddingTop: "calc(env(safe-area-inset-top) + 1rem)" }}>
            <div className="flex flex-col gap-0.5">
              <span className="text-lg font-extrabold">{selCard?.name ?? targetName}</span>
              <span className="text-[13px] text-[#B8B2A7]">Foto {Math.min(lb, n - 1) + 1} / {n} · geser untuk foto lain</span>
            </div>
            <button type="button" onClick={closeLb} aria-label="Tutup" className="inline-flex size-11 items-center justify-center rounded-full bg-[#3A3430] text-white">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} aria-hidden><path d="M6 6l12 12M18 6 6 18" /></svg>
            </button>
          </div>
          <div className="relative flex min-h-0 flex-1">
            <div ref={lbRef} className="flex flex-1 snap-x snap-mandatory overflow-x-auto no-scrollbar"
              onScroll={(e) => { const el = e.currentTarget; const i = Math.round(el.scrollLeft / Math.max(1, el.clientWidth)); if (i !== lb) setLb(i); }}>
              {slides.map((s, i) => (
                <div key={i} className="flex flex-[0_0_100%] snap-start items-center justify-center px-[4%]">
                  <img src={s.url} alt={s.alt} className="block max-h-[72vh] max-w-full rounded-[10px] object-contain" />
                </div>
              ))}
            </div>
            {n > 1 && (
              <>
                <SlideBtn big dir="prev" onClick={() => { const i = (lb - 1 + n) % n; setLb(i); goSlide(i, lbRef.current); }} />
                <SlideBtn big dir="next" onClick={() => { const i = (lb + 1) % n; setLb(i); goSlide(i, lbRef.current); }} />
              </>
            )}
          </div>
          <div className="flex justify-center gap-2.5 overflow-x-auto px-[4%] pb-6 pt-4">
            {slides.map((s, i) => (
              <button key={i} type="button" aria-label={`Lihat foto ${i + 1}`} onClick={() => { setLb(i); goSlide(i, lbRef.current); }}
                className={`h-[54px] w-[72px] flex-none overflow-hidden rounded-lg border-2 p-0 ${i === lb ? "border-[#C9A27A]" : "border-transparent"}`}>
                <img src={s.thumb || s.url} alt="" className="block h-full w-full object-cover" />
              </button>
            ))}
          </div>
        </div>
      )}
    </>
  );
}

function Heading({ title, sub }: { title: string; sub: string }) {
  return (
    <div className="flex flex-col gap-2">
      <h1 className="font-serif text-[32px] font-medium tracking-[-0.01em]">{title}</h1>
      <p className="text-base text-body">{sub}</p>
    </div>
  );
}

function SlideBtn({ dir, onClick, big = false }: { dir: "prev" | "next"; onClick: () => void; big?: boolean }) {
  const pos = dir === "prev" ? (big ? "left-[2%]" : "left-2") : big ? "right-[2%]" : "right-2";
  return (
    <button type="button" onClick={onClick} aria-label={dir === "prev" ? "Foto sebelumnya" : "Foto berikutnya"}
      className={`absolute top-1/2 inline-flex -translate-y-1/2 items-center justify-center rounded-full border-0 text-ink ${pos} ${big ? "size-12 bg-cream/90" : "size-9 bg-white/90"}`}>
      <svg width={big ? 20 : 16} height={big ? 20 : 16} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} aria-hidden>
        <path d={dir === "prev" ? "M15 6l-6 6 6 6" : "M9 6l6 6-6 6"} />
      </svg>
    </button>
  );
}

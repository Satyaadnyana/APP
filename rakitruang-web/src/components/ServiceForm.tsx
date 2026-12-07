"use client";

import { useState } from "react";
import { finishService, startService } from "@/lib/actions/public";
import { normPhone, phoneOk, waLink } from "@/lib/format";
import { compressPair, uploadPair, type Uploaded } from "@/lib/image";
import type { Regency } from "@/lib/queries";
import { WaIcon } from "./site";

type Props = { regions: Regency[]; items: { id: string; name: string }[]; whatsapp: string; maxPhotos: number };
type Photo = { file: File; url: string };

const LEVELS = [
  { id: "ringan", name: "Ringan", desc: "Engsel kendur, handle lepas, lecet, rel laci seret.", c: "#1F7A4D", bg: "#E3F1E9" },
  { id: "sedang", name: "Sedang", desc: "Pintu turun, rel laci patah, HPL mengelupas sebagian.", c: "#8A5A00", bg: "#FBF0D9" },
  { id: "berat", name: "Berat", desc: "Rangka patah, panel lapuk / kena air, ada rayap.", c: "#A23B1E", bg: "#FBEDE7" },
  { id: "belum_dinilai", name: "Belum tahu", desc: "Biar tim yang menilai dari foto.", c: "#4A4640", bg: "#F1EBE2" },
] as const;
const OTHER = "__lainnya";

export default function ServiceForm({ regions, items, whatsapp, maxPhotos }: Props) {
  const max = Math.min(8, maxPhotos || 8);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [reg, setReg] = useState("");
  const [dist, setDist] = useState("");
  const [addr, setAddr] = useState("");
  const [zip, setZip] = useState("");
  const [furn, setFurn] = useState("");
  const [furnText, setFurnText] = useState("");
  const [issue, setIssue] = useState("");
  const [level, setLevel] = useState<string>("");
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState<{ code: string; count: number } | null>(null);

  const regObj = regions.find((r) => r.c === reg) ?? null;
  const distObj = regObj?.d.find((d) => d.c === dist) ?? null;
  const zipList = distObj?.z ?? [];
  const phoneNorm = normPhone(phone);
  const pOk = phoneOk(phoneNorm);
  const zipFull = /^[0-9]{5}$/.test(zip);
  const zipOk = zipFull && zipList.includes(zip);
  const zipBad = !!distObj && zipFull && !zipOk;
  const furnName = furn === OTHER ? (furnText.trim() || "Lainnya") : items.find((i) => i.id === furn)?.name ?? "";

  const checks = [
    { label: "Nama & nomor HP", ok: name.trim().length >= 2 && pOk },
    { label: "Kabupaten/kota & kecamatan", ok: !!distObj },
    { label: "Alamat & kode pos cocok", ok: addr.trim().length >= 10 && zipOk },
    { label: "Jenis furnitur & keluhan", ok: !!furn && issue.trim().length >= 10 },
    { label: "Minimal 1 foto kerusakan", ok: photos.length > 0 },
    { label: "Persetujuan data", ok: consent },
  ];
  const allOk = checks.every((c) => c.ok);
  const lvl = LEVELS.find((l) => l.id === level);

  const addPhotos = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []).filter((f) => f.type.startsWith("image/") || /\.(heic|heif)$/i.test(f.name));
    const add = files.slice(0, max - photos.length).map((file) => ({ file, url: URL.createObjectURL(file) }));
    if (add.length) setPhotos((p) => [...p, ...add]);
    e.target.value = "";
  };

  const submit = async () => {
    if (!allOk || busy) return;
    setError("");
    try {
      setBusy("Mengompres foto…");
      const pairs = [];
      for (const p of photos) pairs.push(await compressPair(p.file));
      setBusy("Menyimpan permintaan…");
      const start = await startService({
        name, phone, district: dist, address: addr, postal: zip,
        itemId: furn && furn !== OTHER ? furn : null,
        itemText: furn === OTHER ? furnText : "",
        issue, level: (level || "belum_dinilai") as "belum_dinilai", photoCount: pairs.length,
        ext: pairs[0].full.ext as "webp" | "jpg", consent,
        website: (document.getElementById("sv-website") as HTMLInputElement | null)?.value ?? "",
      });
      if (!start.ok) throw new Error(start.error);
      const uploaded: Uploaded[] = [];
      for (let i = 0; i < pairs.length; i++) {
        setBusy(`Mengunggah foto ${i + 1} dari ${pairs.length}…`);
        uploaded.push(await uploadPair(start.slots[i], pairs[i]));
      }
      setBusy("Menyelesaikan…");
      const fin = await finishService({ id: start.id, code: start.code, photos: uploaded });
      if (!fin.ok) throw new Error(fin.error);
      setDone({ code: start.code, count: uploaded.length });
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal mengirim. Coba lagi.");
    } finally {
      setBusy("");
    }
  };

  const restart = () => {
    setName(""); setPhone(""); setReg(""); setDist(""); setAddr(""); setZip(""); setFurn(""); setFurnText("");
    setIssue(""); setLevel(""); setPhotos([]); setConsent(false); setDone(null); setError("");
  };

  if (done) {
    const msg = [
      "Halo Admin Rakit Ruang, saya mau service furniture.",
      `• Tiket: ${done.code}`,
      `• Nama: ${name.trim()}`,
      `• HP: ${phoneNorm}`,
      `• Alamat: ${addr.trim()}, Kec. ${distObj?.n ?? ""}, ${regObj?.n ?? ""} ${zip}`,
      `• Furnitur: ${furnName}`,
      `• Keluhan: ${issue.trim()}`,
      `• Perkiraan kerusakan: ${lvl?.name ?? "Belum tahu"}`,
      `• Foto: ${done.count} terunggah`,
    ].join("\n");
    const recap = [
      { k: "Nama", v: name.trim() },
      { k: "Lokasi", v: `Kec. ${distObj?.n ?? ""}, ${regObj?.n ?? ""}` },
      { k: "Furnitur", v: furnName },
      { k: "Perkiraan kerusakan", v: lvl?.name ?? "Belum tahu" },
    ];
    return (
      <main className="mx-auto flex max-w-[760px] flex-col gap-6 px-[5%] pb-[88px] pt-16">
        <div className="flex flex-col gap-5 rounded-3xl border border-line bg-white p-6 sm:p-9">
          <div className="flex size-14 items-center justify-center rounded-full bg-[#E3F1E9]">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#1F7A4D" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
          </div>
          <div className="flex flex-col gap-2">
            <h1 className="font-serif text-[30px] font-medium">Permintaan service terkirim</h1>
            <p className="text-base leading-relaxed text-body">Simpan nomor tiketmu. Tim akan menilai {done.count} foto kerusakan dan menghubungimu untuk jadwal kunjungan.</p>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] bg-cream px-5 py-[18px]">
            <span className="text-sm text-muted-2">Nomor tiket</span>
            <span className="text-2xl font-extrabold tracking-[0.04em]">{done.code}</span>
          </div>
          <div className="flex flex-col gap-2.5 text-[15px]">
            {recap.map((r) => (
              <div key={r.k} className="flex justify-between gap-4 border-b border-[#F1EBE2] pb-2.5">
                <span className="text-muted-2">{r.k}</span><span className="text-right font-bold">{r.v}</span>
              </div>
            ))}
          </div>
          {whatsapp && (
            <a href={waLink(whatsapp, msg)} className="btn-wa self-start px-[26px] py-4 text-base"><WaIcon size={20} /> Lanjut chat admin di WhatsApp</a>
          )}
        </div>
        <button type="button" onClick={restart} className="self-start py-2 text-[15px] font-bold text-wood-deep">Ajukan service lain</button>
      </main>
    );
  }

  return (
    <main className="mx-auto flex max-w-[1240px] flex-wrap items-start gap-8 px-[5%] pb-[72px] pt-10">
      <section className="flex min-w-0 flex-[999_1_560px] flex-col gap-6">
        <div className="flex flex-col gap-2">
          <span className="text-[13px] font-bold tracking-[0.2em] text-wood-dark">SERVICE &amp; PERBAIKAN FURNITUR</span>
          <h1 className="font-serif text-[clamp(28px,3.4vw,38px)] font-medium leading-tight">Furnitur rusak? Kirim fotonya, kami cek dulu.</h1>
          <p className="text-base leading-relaxed text-body">Isi lokasi dan unggah foto kerusakan supaya tim bisa menilai dan menyiapkan alat yang tepat. Admin akan mengabarimu lewat WhatsApp.</p>
        </div>

        <Box no={1} title="Data diri">
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(240px,100%),1fr))] gap-3.5">
            <label className="lbl">Nama lengkap
              <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="mis. Budi Santoso" autoComplete="name" maxLength={80} className="field" />
            </label>
            <label className="lbl">Nomor HP / WhatsApp
              <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="08xx xxxx xxxx" autoComplete="tel" inputMode="tel" className={`field ${phone && !pOk ? "border-danger" : ""}`} />
              <span className="text-xs font-medium text-muted-2">{!phone ? "Dipakai admin untuk menghubungimu." : pOk ? "Tersimpan sebagai " + phoneNorm : "Nomor belum valid"}</span>
            </label>
          </div>
        </Box>

        <Box no={2} title="Lokasi service">
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(240px,100%),1fr))] gap-3.5">
            <label className="lbl">Kabupaten / kota
              <select value={reg} onChange={(e) => { setReg(e.target.value); setDist(""); setZip(""); }} className="field">
                <option value="">Pilih kabupaten / kota</option>
                {regions.map((r) => <option key={r.c} value={r.c}>{r.n}</option>)}
              </select>
            </label>
            <label className="lbl">Kecamatan
              <select value={dist} onChange={(e) => { setDist(e.target.value); setZip(""); }} disabled={!regObj} className="field">
                <option value="">{regObj ? "Pilih kecamatan" : "Pilih kab/kota dulu"}</option>
                {regObj?.d.map((d) => <option key={d.c} value={d.c}>{d.n}</option>)}
              </select>
            </label>
          </div>
          <label className="lbl">Alamat lengkap
            <textarea rows={2} value={addr} onChange={(e) => setAddr(e.target.value)} maxLength={500} placeholder="Jalan, nomor rumah, RT/RW, blok, nama perumahan / tower & unit" autoComplete="street-address" className="field resize-y" />
          </label>
          <div className="flex flex-wrap items-start gap-3.5">
            <label className="lbl flex-[0_1_200px]">Kode pos
              <input type="text" value={zip} onChange={(e) => setZip(e.target.value.replace(/[^0-9]/g, "").slice(0, 5))} maxLength={5} inputMode="numeric" placeholder="5 digit" autoComplete="postal-code"
                className={`field ${zipBad ? "border-danger" : zipOk ? "border-wa" : ""}`} />
            </label>
            {distObj && (
              <div className="flex flex-[1_1_260px] flex-col gap-2 pt-1">
                <span className="text-[13px] text-muted-2">Kode pos di Kec. {distObj.n}:</span>
                <div className="flex flex-wrap gap-1.5">
                  {zipList.map((z) => (
                    <button key={z} type="button" onClick={() => setZip(z)}
                      className={`rounded-full border-[1.5px] px-3 py-1.5 text-sm font-semibold hover:bg-[#E7DCCD] ${zip === z ? "border-wood-dark bg-[#FBF6EF]" : "border-adm-field bg-white"}`}>{z}</button>
                  ))}
                </div>
              </div>
            )}
          </div>
          {zipBad && <span role="alert" className="rounded-[10px] bg-[#FBEDE7] px-3.5 py-2.5 text-sm font-semibold text-danger">Kode pos {zip} tidak ada di Kec. {distObj?.n}. Cek lagi, atau pilih salah satu kode pos di atas.</span>}
        </Box>

        <Box no={3} title="Furnitur & kerusakan">
          <div className="flex flex-wrap gap-3.5">
            <label className="lbl flex-[1_1_260px] sm:max-w-[360px]">Jenis furnitur
              <select value={furn} onChange={(e) => setFurn(e.target.value)} className="field">
                <option value="">Pilih jenis furnitur</option>
                {items.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
                <option value={OTHER}>Lainnya</option>
              </select>
            </label>
            {furn === OTHER && (
              <label className="lbl flex-[1_1_240px]">Sebutkan furniturnya
                <input type="text" value={furnText} onChange={(e) => setFurnText(e.target.value)} maxLength={200} placeholder="mis. pintu kamar, kusen jendela" className="field" />
              </label>
            )}
          </div>
          <label className="lbl">Ceritakan kerusakannya
            <textarea rows={3} value={issue} onChange={(e) => setIssue(e.target.value)} maxLength={2000} placeholder="mis. pintu lemari kanan turun, engsel lepas dari panel. Lemari umur ±4 tahun." className="field resize-y" />
          </label>
          <div className="flex flex-col gap-2.5">
            <span className="text-sm font-semibold">Perkiraan tingkat kerusakan</span>
            <div className="grid grid-cols-[repeat(auto-fit,minmax(min(170px,100%),1fr))] gap-2.5">
              {LEVELS.map((l) => (
                <button key={l.id} type="button" onClick={() => setLevel(l.id)}
                  className={`pick flex flex-col gap-2 rounded-[14px] p-3.5 text-left ${level === l.id ? "border-2 border-wood-dark bg-[#FBF6EF]" : "border-[1.5px] border-line bg-white"}`}>
                  <span className="self-start rounded-full px-2.5 py-1 text-[13px] font-extrabold" style={{ color: l.c, background: l.bg }}>{l.name}</span>
                  <span className="text-[13px] leading-snug text-body">{l.desc}</span>
                </button>
              ))}
            </div>
            <span className="text-[13px] text-muted-2">Tingkat final ditentukan tim setelah melihat foto atau survey.</span>
          </div>
        </Box>

        <Box no={4} title="Foto kerusakan" right={<span className="text-sm font-bold text-wood-deep">{photos.length} / {max} foto</span>}>
          <span className="text-sm leading-normal text-body">Minimal 1 foto. Sebaiknya 1 foto tampak utuh + 1–3 foto dekat bagian yang rusak.</span>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(min(130px,40%),1fr))] gap-3">
            {photos.map((p, i) => (
              <div key={p.url} className="relative">
                <img src={p.url} alt={`Foto kerusakan ${i + 1}`} className="block aspect-square w-full rounded-xl object-cover" />
                <button type="button" onClick={() => { URL.revokeObjectURL(p.url); setPhotos((s) => s.filter((_, j) => j !== i)); }} aria-label={`Hapus foto ${i + 1}`}
                  className="absolute right-1.5 top-1.5 inline-flex size-8 items-center justify-center rounded-full bg-ink/90 text-white">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} aria-hidden><path d="M6 6l12 12M18 6 6 18" /></svg>
                </button>
              </div>
            ))}
            {photos.length < max && (
              <label className="relative flex aspect-square cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[#C9BBA6] bg-[#FBFAF7] p-2 text-center text-[13px] font-bold text-wood-deep">
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></svg>
                Tambah foto
                <input type="file" accept="image/*" multiple onChange={addPhotos} className="absolute h-px w-px opacity-0" />
              </label>
            )}
          </div>
        </Box>

        <label className="flex cursor-pointer items-start gap-3 text-sm leading-normal text-body">
          <input type="checkbox" checked={consent} onChange={() => setConsent((c) => !c)} className="mt-0.5 size-5 flex-none accent-wood-dark" />
          Saya setuju nama, nomor HP, alamat, dan foto ini disimpan Rakit Ruang (PT Cakra Bahtera Sejati) hanya untuk menangani permintaan service ini.
        </label>
        <input id="sv-website" name="website" tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px] h-px w-px opacity-0" />
      </section>

      <aside className="flex flex-[1_1_300px] flex-col gap-4 lg:sticky lg:top-6">
        <div className="flex flex-col gap-4 rounded-[22px] bg-ink p-6 text-cream">
          <span className="text-[13px] font-bold tracking-[0.16em] text-accent-light">SETELAH KAMU KIRIM</span>
          {["Tim kami menilai foto kerusakanmu.", "Admin menghubungimu lewat WhatsApp untuk ongkos ke lokasi, perkiraan biaya, dan jadwal kunjungan.", "Teknisi datang dan memperbaiki sesuai kesepakatan."].map((t, i) => (
            <div key={i} className="flex items-start gap-3">
              <span className="inline-flex size-[26px] flex-none items-center justify-center rounded-full bg-[#3A3430] text-[13px] font-bold text-accent-light">{i + 1}</span>
              <span className="text-sm leading-normal text-[#E5DDD2]">{t}</span>
            </div>
          ))}
        </div>
        <div className="card flex flex-col gap-3.5 p-6">
          <span className="text-[13px] font-bold tracking-[0.16em] text-wood-dark">KELENGKAPAN</span>
          {checks.map((c) => (
            <div key={c.label} className="flex items-center gap-2.5 text-sm">
              <span aria-hidden className={`inline-flex size-[22px] flex-none items-center justify-center rounded-full text-xs font-extrabold ${c.ok ? "bg-wa text-white" : "border-[1.5px] border-[#C9BBA6] bg-white"}`}>{c.ok ? "✓" : ""}</span>
              <span className={c.ok ? "font-bold text-ink" : "font-medium text-muted-2"}>{c.label}</span>
            </div>
          ))}
          {error && <span role="alert" className="rounded-[10px] bg-[#FBEDE7] px-3.5 py-2.5 text-sm font-semibold text-danger">{error}</span>}
          <button type="button" onClick={submit} disabled={!allOk || !!busy} className="btn-wood mt-1.5 py-4 text-base">{busy || "Kirim permintaan service"}</button>
          <span className="text-[13px] leading-normal text-muted-2">Setelah terkirim kamu dapat nomor tiket, lalu lanjut chat admin di WhatsApp.</span>
        </div>
      </aside>
    </main>
  );
}

function Box({ no, title, right, children }: { no: number; title: string; right?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="card flex flex-col gap-4 p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2.5 font-serif text-[19px] font-medium">
          <span className="inline-flex size-7 items-center justify-center rounded-full bg-ink font-sans text-[13px] text-white">{no}</span>{title}
        </h2>
        {right}
      </div>
      {children}
    </div>
  );
}

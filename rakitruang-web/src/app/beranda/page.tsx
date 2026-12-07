import type { Metadata } from "next";
import Link from "next/link";
import { Arrow, Img, Mark } from "@/components/site";
import { billableQty, rpShort } from "@/lib/format";
import { getCatalog, getProjects, getSettings, getSiteMedia, type Catalog } from "@/lib/queries";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Beranda" };

const WHYS = [
  { no: "01", title: "Design & build", desc: "Satu pintu dari konsep, gambar kerja, produksi, sampai instalasi." },
  { no: "02", title: "Workshop sendiri", desc: "Produksi dipantau langsung, kualitas dan jadwal lebih terkontrol." },
  { no: "03", title: "Bahan jelas, harga per meter", desc: "PVC board sampai MDF/MMR, dijelaskan apa adanya. Harga sudah termasuk desain, hardware, kirim & pasang." },
  { no: "04", title: "Area Jabodetabek", desc: "Rumah tapak maupun apartemen, survey dan pasang langsung ke lokasi." },
];
const STEPS = [
  { no: "1", title: "Konsultasi", desc: "Pilih model & bahan lewat web, lalu diskusi kebutuhan dengan admin via WhatsApp." },
  { no: "2", title: "Survey & ukur", desc: "Tim datang ke lokasi untuk mengukur detail ruangan." },
  { no: "3", title: "Desain & RAB final", desc: "Gambar desain dan rincian biaya final untuk kamu setujui." },
  { no: "4", title: "Produksi", desc: "Furnitur dikerjakan di workshop kami." },
  { no: "5", title: "Instalasi", desc: "Pemasangan di lokasi dan serah terima." },
];
const FAQS = [
  { q: "Apakah harus daftar akun?", a: "Tidak perlu. Kamu bisa langsung konsultasi desain dan melihat estimasi tanpa login." },
  { q: "Apakah estimasi di web sudah harga final?", a: "Belum. Estimasi adalah gambaran awal; harga final ditentukan setelah survey dan desain disetujui." },
  { q: "Area mana saja yang dilayani?", a: "Jakarta, Bogor, Depok, Tangerang, dan Bekasi." },
  { q: "Bisa pesan satu furnitur saja?", a: "Bisa. Pilih jalur “Per Item” saat konsultasi, misalnya hanya lemari atau backdrop TV." },
  { q: "Bagaimana cara pembayaran?", a: "Detail pembayaran dijelaskan oleh admin melalui WhatsApp setelah desain disepakati." },
  { q: "Bisa servis furnitur yang bukan buatan Rakit Ruang?", a: "Bisa. Ajukan lewat halaman Service Furniture: isi lokasi dan unggah foto kerusakan. Admin akan mengabarkan ongkos ke lokasi, biaya perbaikan, dan jadwal lewat WhatsApp setelah tim menilai foto." },
];

/** Contoh estimasi untuk kartu hero: ruangan pertama yang semua itemnya sudah berharga. */
function sampleEstimate(c: Catalog, minM: number) {
  for (const room of c.rooms) {
    if (!room.items.length) continue;
    for (const mat of c.materials) {
      let total = 0;
      const ok = room.items.every((id) => {
        const it = c.items.find((i) => i.id === id);
        const pr = c.prices[`${id}:${mat.id}`];
        const q = it ? billableQty(it.method, it.d[0], it.d[1], it.d[2], minM) : null;
        if (!it || !pr || q === null) return false;
        total += q * pr.unit;
        return true;
      });
      if (ok) return { label: `${room.name} · ${mat.name}`.toUpperCase(), total, count: room.items.length };
    }
  }
  return null;
}

export default async function Beranda() {
  const [cat, projects, settings, media] = await Promise.all([getCatalog(), getProjects(), getSettings(), getSiteMedia()]);
  const est = sampleEstimate(cat, settings.minMeter);
  const heroImg = media.beranda_hero?.url ?? "";
  const heroSmall = media.beranda_hero_2?.url || media.beranda_hero_3?.url || "";
  const ruanganImg = media.konsultasi_ruangan?.url || heroImg;
  const itemImg = media.konsultasi_item?.url || heroSmall;
  const serviceImg = media.beranda_hero_3?.url || "";

  const bentoModels = cat.models.filter((m) => m.photos.length).slice(0, 3);
  const bentoSpan = ["sm:col-span-2 sm:row-span-2", "sm:col-span-2", ""];
  const itemName = (id: string) => cat.items.find((i) => i.id === id)?.name ?? "";
  const roomName = (id: string | null) => cat.rooms.find((r) => r.id === id)?.name ?? "";
  const [p0, ...pRest] = projects;
  const wa = settings.whatsapp;

  return (
    <div className="bg-cream text-ink">
      {/* NAV */}
      <header className="sticky top-0 z-20 border-b border-[rgba(43,39,36,.08)] bg-[rgba(251,248,243,.82)] backdrop-blur-md" style={{ paddingTop: "env(safe-area-inset-top)" }}>
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-4 px-[5%] py-3.5">
          <Link href="/" className="flex items-center gap-2.5" aria-label="Rakit Ruang — kembali ke awal">
            <Mark size={26} />
            <span className="font-serif text-[19px] font-semibold">Rakit Ruang</span>
          </Link>
          <nav className="hidden flex-wrap gap-6 text-sm font-medium text-muted md:flex">
            {[["#layanan", "Layanan"], ["#gaya", "Model"], ["#bahan", "Bahan"], ["#proses", "Cara Kerja"], ["#portofolio", "Portofolio"], ["#faq", "FAQ"]].map(([h, l]) => (
              <a key={h} href={h} className="hover:text-wood">{l}</a>
            ))}
            <Link href="/service" className="hover:text-wood">Service</Link>
          </nav>
          <Link href="/konsultasi" className="rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-cream transition hover:-translate-y-0.5">Konsultasi Desain</Link>
        </div>
      </header>

      {/* HERO */}
      <section className="mx-auto flex max-w-[1280px] flex-wrap items-center gap-14 px-[5%] pb-[72px] pt-16">
        <div className="flex flex-[1_1_440px] flex-col gap-6">
          <span className="inline-flex animate-rise items-center gap-3 eyebrow"><span className="h-px w-8 bg-wood" />INTERIOR DESIGN &amp; BUILD · JABODETABEK</span>
          <h1 className="animate-rise font-serif text-[clamp(40px,5vw,68px)] font-medium leading-[1.04] tracking-[-0.015em] text-balance">
            Dari sketsa sampai terpasang, <em className="text-wood">dirakit satu tim.</em>
          </h1>
          <p className="max-w-[520px] text-lg leading-[1.7] text-muted">
            Rakit Ruang merancang dan memproduksi kitchen set, lemari, backdrop, dan furnitur custom untuk rumah dan apartemen, dikerjakan di workshop kami sendiri.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link href="/konsultasi" className="rounded-full bg-wood px-7 py-4 text-base font-semibold text-white transition hover:-translate-y-0.5 hover:shadow-lg">Mulai Konsultasi &amp; Estimasi</Link>
            <a href="#portofolio" className="rounded-full border-[1.5px] border-ink px-6 py-[15px] text-base font-semibold transition hover:-translate-y-0.5">Lihat Portofolio</a>
          </div>
          <div className="flex flex-wrap gap-8 border-t border-line-2 pt-4">
            {[[`${cat.materials.length} material`, "PVC board sampai MDF/MMR"], ["Satu tim", "desain, produksi, pasang"], ["Tanpa login", "langsung cek estimasi"]].map(([a, b]) => (
              <div key={a} className="flex flex-col gap-0.5"><span className="font-serif text-[26px] font-semibold">{a}</span><span className="text-[13px] text-muted-2">{b}</span></div>
            ))}
          </div>
        </div>
        <div className="relative flex-[1_1_480px] pb-10">
          <div className="zoom rounded-[28px] shadow-[0_30px_70px_rgba(43,39,36,.22)]">
            <Img src={heroImg} alt={media.beranda_hero?.alt} className="aspect-[5/4] w-full" label="" />
          </div>
          {heroSmall && (
            <div className="zoom absolute bottom-0 left-[-12px] w-[36%] rounded-[20px] border-[6px] border-cream shadow-[0_18px_40px_rgba(43,39,36,.2)] sm:left-[-24px]">
              <img src={heroSmall} alt={media.beranda_hero_2?.alt ?? ""} className="block aspect-square w-full object-cover" />
            </div>
          )}
          {est && (
            <div className="absolute bottom-[58px] right-[18px] flex flex-col gap-0.5 rounded-2xl bg-[rgba(251,248,243,.94)] px-4 py-3.5 shadow-[0_12px_30px_rgba(43,39,36,.18)] backdrop-blur">
              <span className="text-[11px] font-bold tracking-[0.14em] text-wood-dark">{est.label}</span>
              <span className="font-serif text-[22px] font-semibold">± {rpShort(est.total)}</span>
              <span className="text-xs text-muted-2">{est.count} item, termasuk desain, kirim &amp; pasang</span>
            </div>
          )}
        </div>
      </section>

      {/* LAYANAN */}
      <section id="layanan" className="mx-auto flex max-w-[1280px] scroll-mt-20 flex-col gap-9 px-[5%] pb-20 pt-12">
        <div className="flex max-w-[640px] flex-col gap-3">
          <span className="eyebrow">LAYANAN</span>
          <h2 className="h-section">Satu ruangan penuh, satu furnitur, atau perbaikan.</h2>
        </div>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(320px,100%),1fr))] gap-5">
          <ServiceCard href="/konsultasi" img={ruanganImg} title="Per Ruangan" desc="Desain menyeluruh untuk satu ruang: furnitur, tata letak, dan finishing yang serasi." chips={cat.rooms.map((r) => r.name)} />
          <ServiceCard href="/konsultasi" img={itemImg} title="Per Item Interior" desc="Butuh satu furnitur saja? Pesan custom sesuai ukuran ruangmu." chips={cat.items.slice(0, 6).map((i) => i.name)} />
          <Link href="/service" className="lift flex flex-col overflow-hidden rounded-3xl bg-ink text-cream">
            <div className="zoom relative">
              <Img src={serviceImg} className="aspect-[16/10] w-full" label="" />
              <span className="absolute left-3.5 top-3.5 rounded-full bg-accent px-2.5 py-1 text-[11px] font-bold tracking-[0.14em] text-ink">BARU</span>
            </div>
            <div className="flex flex-col gap-3.5 p-6">
              <h3 className="font-serif text-[26px] font-semibold">Service Furniture</h3>
              <p className="text-[15px] leading-relaxed text-[#D9CFC2]">Perbaikan furnitur di rumahmu. Kirim foto kerusakan, admin kabari biaya dan jadwal lewat WhatsApp.</p>
              <div className="flex flex-wrap gap-1.5">
                {["Engsel & handle", "Pintu turun", "Rel laci", "HPL mengelupas"].map((c) => (
                  <span key={c} className="rounded-full border border-muted px-3 py-1.5 text-[13px]">{c}</span>
                ))}
              </div>
            </div>
          </Link>
        </div>
      </section>

      {/* MODEL */}
      <section id="gaya" className="scroll-mt-20 bg-sand">
        <div className="mx-auto flex max-w-[1280px] flex-col gap-9 px-[5%] py-[84px]">
          <div className="flex flex-wrap items-end justify-between gap-5">
            <div className="flex max-w-[640px] flex-col gap-3">
              <span className="eyebrow">MODEL DESAIN</span>
              <h2 className="h-section">Hasil kerja kami, siap jadi inspirasi ruangmu.</h2>
            </div>
            <Link href="/konsultasi" className="inline-flex items-center gap-2 text-[15px] font-semibold text-[#7D4F2D]">Coba pilih model <Arrow /></Link>
          </div>
          <div className="grid auto-rows-[250px] grid-flow-dense grid-cols-1 gap-4 sm:grid-cols-[repeat(auto-fit,minmax(250px,1fr))]">
            {bentoModels.map((m, i) => (
              <Link key={m.id} href="/konsultasi" className={`zoom relative block rounded-[22px] bg-[#E9E1D5] ${bentoSpan[i]}`}>
                <img src={m.photos[0].url} alt={m.photos[0].alt || m.name} className="absolute inset-0 h-full w-full object-cover" />
                <div aria-hidden className="absolute inset-0 bg-[linear-gradient(0deg,rgba(31,28,26,.8)_0%,rgba(31,28,26,0)_58%)]" />
                <div className="absolute inset-x-5 bottom-[18px] flex items-end justify-between gap-3 text-cream">
                  <div className="flex flex-col gap-1">
                    <span className="font-serif text-[23px] font-semibold">{m.name}</span>
                    <span className="text-[13px] text-[#EDE6DB]">{[roomName(m.roomId), m.items.map(itemName).filter(Boolean).join(", ")].filter(Boolean).join(" · ")}</span>
                  </div>
                  <span className="inline-flex flex-none items-center gap-1.5 rounded-full border border-[rgba(251,248,243,.4)] bg-[rgba(251,248,243,.18)] px-2.5 py-1 text-xs font-semibold backdrop-blur">{m.photos.length} foto</span>
                </div>
              </Link>
            ))}
            <Link href="/konsultasi" className="relative flex flex-col justify-between rounded-[22px] bg-ink p-6 text-cream">
              <Mark size={28} light />
              <div className="flex flex-col gap-2">
                <span className="font-serif text-[22px] font-semibold leading-tight">{bentoModels.length ? "Gaya lain segera hadir" : "Model desain segera hadir"}</span>
                <span className="text-sm leading-relaxed text-[#D9CFC2]">Punya referensi sendiri? Kirim lewat Konsultasi, kami bantu desain custom.</span>
              </div>
            </Link>
          </div>
        </div>
      </section>

      {/* KENAPA */}
      <section className="mx-auto flex max-w-[1280px] flex-wrap items-start gap-12 px-[5%] py-[88px]">
        <div className="flex flex-[1_1_320px] flex-col gap-3.5">
          <span className="eyebrow">KENAPA RAKIT RUANG</span>
          <h2 className="h-section">Rakit bareng tim yang mengerjakan semuanya sendiri.</h2>
        </div>
        <div className="grid flex-[2_1_560px] grid-cols-[repeat(auto-fit,minmax(min(250px,100%),1fr))] gap-x-8">
          {WHYS.map((w) => (
            <div key={w.no} className="flex flex-col gap-2.5 border-t border-line-2 pb-[30px] pt-6">
              <span className="font-serif text-[15px] italic text-wood">{w.no}</span>
              <h3 className="text-[19px] font-semibold">{w.title}</h3>
              <p className="text-[15px] leading-relaxed text-muted">{w.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* BAHAN */}
      <section id="bahan" className="scroll-mt-20 bg-ink text-cream">
        <div className="mx-auto flex max-w-[1280px] flex-col gap-9 px-[5%] py-[84px]">
          <div className="flex flex-wrap items-end justify-between gap-5">
            <div className="flex max-w-[640px] flex-col gap-3">
              <span className="text-xs font-semibold tracking-[0.24em] text-accent-light">PILIHAN BAHAN</span>
              <h2 className="h-section">{cat.materials.length} material, pilih sesuai ruang dan pemakaian.</h2>
              <p className="text-base leading-relaxed text-[#D9CFC2]">Finishing standar: luar HPL, dalam PVC sheet. Harga per meter sudah termasuk desain, hardware, kirim &amp; pasang.</p>
            </div>
            <span className="text-[13px] text-[#B5AA9C]">Geser untuk melihat semua →</span>
          </div>
          <div className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-3.5 [scrollbar-color:#5A524B_transparent] [scrollbar-width:thin]">
            {cat.materials.map((m, i) => (
              <div key={m.id} className="flex flex-[0_0_min(270px,78%)] snap-start flex-col gap-3 rounded-[22px] border border-[#443D37] bg-[#35302C] px-3 pb-[22px] pt-3">
                <div className="zoom rounded-[14px]"><Img src={m.img} alt={`Contoh bahan ${m.name}`} className="aspect-square w-full" /></div>
                <div className="flex flex-1 flex-col gap-2 px-2">
                  <span className="text-[11px] font-bold tracking-[0.16em] text-[#D9A57A]">MATERIAL {String(i + 1).padStart(2, "0")}</span>
                  <h3 className="font-serif text-2xl font-semibold">{m.name}</h3>
                  {m.desc && <p className="text-sm leading-relaxed text-[#D9CFC2]">{m.desc}</p>}
                  {m.fit && <span className="text-[13px] leading-normal text-[#B5AA9C]">Cocok: {m.fit}</span>}
                  {m.fromPrice !== null ? (
                    <span className="mt-auto self-start rounded-full bg-[#D9A57A] px-3 py-1.5 text-[13px] font-bold text-ink">Mulai {rpShort(m.fromPrice)} / m</span>
                  ) : (
                    <span className="mt-auto self-start rounded-full border border-muted-2 px-3 py-1.5 text-[13px] font-bold text-[#CFC5B8]">Harga menyusul</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* PROSES */}
      <section id="proses" className="mx-auto flex max-w-[1280px] scroll-mt-20 flex-col gap-11 px-[5%] py-[88px]">
        <div className="flex max-w-[640px] flex-col gap-3">
          <span className="eyebrow">CARA KERJA</span>
          <h2 className="h-section">Lima langkah, dari ide sampai terpasang.</h2>
        </div>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(200px,100%),1fr))] gap-7">
          {STEPS.map((s) => (
            <div key={s.no} className="flex flex-col gap-3.5">
              <div className="flex items-center gap-3">
                <span className="inline-flex size-11 flex-none items-center justify-center rounded-full bg-ink font-serif text-[17px] font-semibold text-cream">{s.no}</span>
                <span aria-hidden className="flex-1 border-t-[1.5px] border-dashed border-[#D6CBBB]" />
              </div>
              <h3 className="text-[19px] font-semibold">{s.title}</h3>
              <p className="text-[15px] leading-relaxed text-muted">{s.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* PORTOFOLIO */}
      <section id="portofolio" className="scroll-mt-20 bg-sand">
        <div className="mx-auto flex max-w-[1280px] flex-col gap-9 px-[5%] py-[84px]">
          <div className="flex flex-wrap items-end justify-between gap-5">
            <div className="flex flex-col gap-3">
              <span className="eyebrow">PORTOFOLIO</span>
              <h2 className="h-section">Proyek yang sudah kami rakit</h2>
            </div>
            <a href={`https://instagram.com/${settings.instagram}`} target="_blank" rel="noopener noreferrer" className="text-sm text-muted-2 hover:text-wood">Selengkapnya di Instagram @{settings.instagram}</a>
          </div>
          {p0 ? (
            <div className="flex flex-wrap gap-5">
              <div className="lift flex flex-[3_1_520px] flex-col overflow-hidden rounded-3xl bg-white">
                <div className="zoom"><Img src={p0.cover} alt={p0.title} className="aspect-[16/10] w-full" /></div>
                <div className="flex flex-col gap-1.5 px-6 py-5">
                  <span className="font-serif text-2xl font-semibold">{p0.title}{p0.location ? ` · ${p0.location}` : ""}</span>
                  {p0.description && <span className="text-sm text-muted-2">{p0.description}</span>}
                </div>
              </div>
              {pRest.length > 0 && (
                <div className="flex flex-[2_1_340px] flex-col gap-5">
                  {pRest.slice(0, 3).map((p) => (
                    <div key={p.id} className="lift flex flex-1 flex-col overflow-hidden rounded-3xl bg-white">
                      <div className="zoom"><Img src={p.cover} alt={p.title} className="aspect-video w-full" /></div>
                      <div className="flex flex-col gap-1 px-5 py-4">
                        <span className="font-serif text-[19px] font-semibold">{p.title}{p.location ? ` · ${p.location}` : ""}</span>
                        {p.description && <span className="text-[13px] text-muted-2">{p.description}</span>}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <p className="rounded-3xl bg-white p-8 text-muted">Portofolio sedang kami siapkan. Sementara itu, lihat hasil kerja kami di Instagram @{settings.instagram}.</p>
          )}
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="mx-auto flex max-w-[1280px] scroll-mt-20 flex-wrap items-start gap-12 px-[5%] py-[88px]">
        <div className="flex flex-[1_1_300px] flex-col gap-3">
          <span className="eyebrow">FAQ</span>
          <h2 className="h-section">Yang sering ditanyakan</h2>
        </div>
        <div className="flex flex-[2_1_520px] flex-col">
          {FAQS.map((f) => (
            <details key={f.q} className="border-b border-line-2 py-[22px]">
              <summary className="flex items-center justify-between gap-4 text-[17px] font-semibold">
                {f.q}
                <span aria-hidden className="plus inline-flex size-8 flex-none items-center justify-center rounded-full bg-sand text-xl font-normal text-[#7D4F2D] transition-transform">+</span>
              </summary>
              <p className="mt-3 max-w-[640px] text-[15px] leading-[1.7] text-muted">{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-[1280px] px-[5%] pb-[88px]">
        <div className="relative flex min-h-[340px] items-center overflow-hidden rounded-[30px] bg-ink">
          {itemImg && <img src={itemImg} alt="" aria-hidden className="absolute inset-0 h-full w-full object-cover" />}
          <div aria-hidden className="absolute inset-0 bg-[linear-gradient(90deg,rgba(31,28,26,.92)_0%,rgba(31,28,26,.72)_50%,rgba(31,28,26,.4)_100%)]" />
          <div className="relative flex max-w-[620px] flex-col gap-4 px-[6%] py-14 text-cream">
            <h2 className="font-serif text-[clamp(30px,3.4vw,44px)] font-medium leading-[1.12]">Sudah kebayang ruangannya? <em className="text-accent-light">Cek estimasinya dulu.</em></h2>
            <p className="text-base leading-relaxed text-[#EDE6DB]">Tanpa daftar akun. Setelah cocok, lanjut ngobrol dengan admin lewat WhatsApp.</p>
            <div className="flex flex-wrap gap-3">
              <Link href="/konsultasi" className="rounded-full bg-cream px-7 py-4 text-base font-semibold text-ink transition hover:-translate-y-0.5">Mulai Konsultasi</Link>
              <Link href="/service" className="rounded-full border-[1.5px] border-[rgba(251,248,243,.6)] px-6 py-[15px] text-base font-semibold text-cream transition hover:-translate-y-0.5">Ajukan Service</Link>
            </div>
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="bg-ink text-[#B5AA9C]">
        <div className="mx-auto flex max-w-[1280px] flex-col gap-9 px-[5%] pb-10 pt-14">
          <div className="flex flex-wrap justify-between gap-8 text-sm">
            <div className="flex max-w-[340px] flex-col gap-3.5">
              <div className="flex items-center gap-2.5 text-cream"><Mark size={26} light /><span className="font-serif text-[19px] font-semibold">Rakit Ruang</span></div>
              <span className="leading-relaxed">Jasa desain &amp; pembuatan interior custom, serta service furnitur, untuk wilayah Jabodetabek.</span>
            </div>
            <div className="flex flex-col gap-2">
              <span className="font-semibold text-cream">Kontak</span>
              {wa && <a href={`https://wa.me/${wa}`} className="hover:text-cream">WhatsApp: +{wa}</a>}
              <a href={`https://instagram.com/${settings.instagram}`} target="_blank" rel="noopener noreferrer" className="hover:text-cream">Instagram: @{settings.instagram}</a>
              {settings.workshopAddress && <span>Workshop: {settings.workshopAddress}</span>}
            </div>
            {settings.openingHours && (
              <div className="flex flex-col gap-2">
                <span className="font-semibold text-cream">Jam Operasional</span>
                <span className="whitespace-pre-line">{settings.openingHours}</span>
              </div>
            )}
          </div>
          <div className="flex flex-wrap justify-between gap-4 border-t border-[#443D37] pt-5 text-[13px]">
            <span>© {new Date().getFullYear()} Rakit Ruang · PT Cakra Bahtera Sejati</span>
            <span>Data yang kamu kirim hanya dipakai untuk menangani permintaanmu.</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

function ServiceCard({ href, img, title, desc, chips }: { href: string; img: string; title: string; desc: string; chips: string[] }) {
  return (
    <Link href={href} className="lift flex flex-col overflow-hidden rounded-3xl border border-[#EDE5DA] bg-white">
      <div className="zoom"><Img src={img} className="aspect-[16/10] w-full" label="" /></div>
      <div className="flex flex-col gap-3.5 p-6">
        <h3 className="font-serif text-[26px] font-semibold">{title}</h3>
        <p className="text-[15px] leading-relaxed text-muted">{desc}</p>
        <div className="flex flex-wrap gap-1.5">
          {chips.map((c) => (
            <span key={c} className="rounded-full bg-sand px-3 py-1.5 text-[13px]">{c}</span>
          ))}
        </div>
      </div>
    </Link>
  );
}

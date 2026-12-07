import Link from "next/link";
import { Arrow, Mark } from "@/components/site";
import { getSettings, getSiteMedia } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function Home() {
  const [media, settings] = await Promise.all([getSiteMedia(), getSettings()]);
  const hero = media.main_1?.url || media.beranda_hero?.url || "";
  const thumbs = [media.main_1, media.main_2, media.main_3].filter((m) => m?.url);

  return (
    <div className="relative flex min-h-dvh flex-col overflow-hidden bg-ink-deep text-cream">
      {hero && (
        <img src={hero} alt="" aria-hidden className="absolute inset-0 block h-full w-full animate-slowzoom object-cover" />
      )}
      <div aria-hidden className="absolute inset-0 bg-[linear-gradient(90deg,rgba(31,28,26,.92)_0%,rgba(31,28,26,.72)_42%,rgba(31,28,26,.25)_100%)]" />
      <div aria-hidden className="absolute inset-x-0 bottom-0 h-[55%] bg-[linear-gradient(0deg,rgba(31,28,26,.95)_0%,rgba(31,28,26,0)_100%)]" />

      <div className="relative z-10 mx-auto flex w-full max-w-[1280px] flex-1 flex-col gap-12 px-[5%] pb-10 pt-7" style={{ paddingTop: "calc(env(safe-area-inset-top) + 1.75rem)" }}>
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Mark size={30} light />
            <div className="flex flex-col gap-0.5">
              <span className="font-serif text-[19px] font-semibold tracking-[0.01em]">Rakit Ruang</span>
              <span className="text-[11px] tracking-[0.2em] text-[#D9CFC2]">PT CAKRA BAHTERA SEJATI</span>
            </div>
          </div>
          <div className="flex items-center gap-2.5 rounded-full border border-[rgba(243,237,228,.22)] bg-[rgba(251,248,243,.1)] px-3.5 py-2 text-[13px] text-[#EDE6DB] backdrop-blur-md">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden><path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z" /><circle cx="12" cy="10" r="2.5" /></svg>
            Melayani Jabodetabek
          </div>
        </header>

        <main className="flex flex-1 flex-col justify-end gap-11">
          <div className="flex max-w-[700px] flex-col gap-5">
            <span className="inline-flex animate-rise items-center gap-3 text-xs font-semibold tracking-[0.24em] text-accent-light">
              <span className="h-px w-8 bg-accent" />DESIGN &amp; BUILD · CUSTOM FURNITURE · SERVICE
            </span>
            <h1 className="animate-rise font-serif text-[clamp(40px,5.6vw,76px)] font-medium leading-[1.04] tracking-[-0.015em] text-balance [animation-delay:.08s]">
              Ruang impianmu, <em className="text-accent-light">dirakit rapi</em> dari desain sampai terpasang.
            </h1>
            <p className="max-w-[560px] animate-rise text-lg leading-[1.65] text-[#E5DDD2] [animation-delay:.18s]">
              Mau kenalan dulu, cari desain dan estimasi biaya, atau perbaiki furnitur yang rusak? Pilih jalurmu.
            </p>
          </div>

          <div className="grid animate-rise grid-cols-[repeat(auto-fit,minmax(min(290px,100%),1fr))] gap-4 [animation-delay:.28s]">
            <Link href="/konsultasi" className="group flex min-h-[210px] flex-col justify-between gap-7 rounded-[22px] border border-cream bg-cream p-6 text-ink shadow-[0_24px_60px_rgba(0,0,0,.35)] transition duration-300 hover:-translate-y-1.5 hover:bg-white">
              <div className="flex flex-col gap-2.5">
                <div className="flex items-center justify-between gap-2.5">
                  <span className="text-xs font-bold tracking-[0.14em] text-wood">PALING DICARI</span>
                  <span className="rounded-full bg-sand px-3 py-1 text-xs font-semibold text-[#7D4F2D]">± 3 menit</span>
                </div>
                <h2 className="font-serif text-[28px] font-semibold">Konsultasi Desain</h2>
                <p className="text-[15px] leading-relaxed text-muted">Pilih ruangan atau furnitur, model, bahan, dan ukuran. Estimasi biayanya langsung keluar.</p>
              </div>
              <span className="inline-flex items-center gap-2.5 text-[15px] font-semibold text-[#7D4F2D]">Mulai konsultasi <Arrow className="transition group-hover:translate-x-1" /></span>
            </Link>

            <Link href="/service" className="group flex min-h-[210px] flex-col justify-between gap-7 rounded-[22px] border border-[rgba(243,237,228,.24)] bg-[rgba(251,248,243,.09)] p-6 backdrop-blur-lg transition duration-300 hover:-translate-y-1.5 hover:border-[rgba(243,237,228,.5)] hover:bg-[rgba(251,248,243,.16)]">
              <div className="flex flex-col gap-2.5">
                <div className="flex items-center justify-between gap-2.5">
                  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#E3C3A2" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-.6-.6-2.4z" /></svg>
                  <span className="rounded-full border border-[rgba(243,237,228,.3)] px-3 py-1 text-xs font-semibold text-[#EDE6DB]">Kirim foto</span>
                </div>
                <h2 className="font-serif text-[28px] font-semibold">Service Furniture</h2>
                <p className="text-[15px] leading-relaxed text-[#E0D8CD]">Engsel lepas, pintu turun, HPL mengelupas? Kirim foto kerusakannya, admin kabari biaya dan jadwalnya.</p>
              </div>
              <span className="inline-flex items-center gap-2.5 text-[15px] font-semibold">Ajukan service <Arrow className="transition group-hover:translate-x-1" /></span>
            </Link>

            <Link href="/beranda" className="group flex min-h-[210px] flex-col justify-between gap-7 rounded-[22px] border border-[rgba(243,237,228,.24)] bg-[rgba(251,248,243,.09)] p-6 backdrop-blur-lg transition duration-300 hover:-translate-y-1.5 hover:border-[rgba(243,237,228,.5)] hover:bg-[rgba(251,248,243,.16)]">
              <div className="flex flex-col gap-2.5">
                <div className="flex gap-1.5">
                  {thumbs.length
                    ? thumbs.map((m, i) => <img key={i} src={m!.url} alt="" className="h-[34px] w-11 rounded-lg object-cover" />)
                    : [0, 1, 2].map((i) => <div key={i} className="ph h-[34px] w-11 rounded-lg opacity-60" />)}
                </div>
                <h2 className="font-serif text-[28px] font-semibold">Kenali Rakit Ruang</h2>
                <p className="text-[15px] leading-relaxed text-[#E0D8CD]">Layanan, pilihan bahan, cara kerja, dan portofolio proyek kami.</p>
              </div>
              <span className="inline-flex items-center gap-2.5 text-[15px] font-semibold">Lihat beranda <Arrow className="transition group-hover:translate-x-1" /></span>
            </Link>
          </div>

          <div className="flex flex-wrap justify-between gap-5 border-t border-[rgba(243,237,228,.16)] pt-4 text-[13px] text-[#CFC5B8]">
            <div className="flex flex-wrap gap-7">
              <span>Tanpa daftar / login</span>
              <span>Estimasi biaya transparan</span>
              <span>Produksi di workshop sendiri</span>
            </div>
            <a href={`https://instagram.com/${settings.instagram}`} target="_blank" rel="noopener noreferrer" className="hover:text-white">Instagram @{settings.instagram}</a>
          </div>
        </main>
      </div>
    </div>
  );
}

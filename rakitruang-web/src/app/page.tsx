import Link from "next/link";
import { Arrow, Mark } from "@/components/site";
import { getSettings, getSiteMedia } from "@/lib/queries";

export const dynamic = "force-dynamic";

const GLASS =
  "group flex min-h-[150px] flex-col justify-between gap-6 rounded-[24px] border border-[rgba(243,237,228,.22)] bg-[rgba(251,248,243,.08)] p-6 backdrop-blur-lg transition duration-300 hover:-translate-y-1.5 hover:border-[rgba(243,237,228,.5)] hover:bg-[rgba(251,248,243,.15)]";

function Circle({ dark = false }: { dark?: boolean }) {
  return (
    <span className={`inline-flex size-11 flex-none items-center justify-center rounded-full transition group-hover:translate-x-1 ${dark ? "bg-ink text-cream" : "bg-cream text-ink"}`}>
      <Arrow />
    </span>
  );
}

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

        <main className="flex flex-1 flex-col justify-end gap-12">
          <div className="flex max-w-[680px] flex-col gap-5">
            <span className="inline-flex animate-rise items-center gap-3 text-xs font-semibold tracking-[0.24em] text-accent-light">
              <span className="h-px w-8 bg-accent" />A SPACE SPECIALLY DESIGNED FOR YOU
            </span>
            <h1 className="animate-rise font-serif text-[clamp(44px,6.4vw,92px)] font-medium leading-[1] tracking-[-0.02em] text-balance [animation-delay:.08s]">
              Ruang impianmu, <em className="text-accent-light">dirakit rapi.</em>
            </h1>
          </div>

          <div className="grid animate-rise grid-cols-[repeat(auto-fit,minmax(min(260px,100%),1fr))] gap-3.5 [animation-delay:.2s]">
            <Link href="/konsultasi" className="group flex min-h-[150px] flex-col justify-between gap-6 rounded-[24px] bg-cream p-6 text-ink shadow-[0_24px_60px_rgba(0,0,0,.35)] transition duration-300 hover:-translate-y-1.5 hover:bg-white">
              <span className="self-start rounded-full bg-sand px-3 py-1 text-xs font-semibold text-wood-deep">Estimasi ± 3 menit</span>
              <span className="flex items-center justify-between gap-3">
                <span className="font-serif text-[26px] font-semibold leading-tight">Konsultasi Desain</span>
                <Circle dark />
              </span>
            </Link>

            <Link href="/service" className={GLASS}>
              <span className="self-start rounded-full border border-[rgba(243,237,228,.3)] px-3 py-1 text-xs font-semibold text-[#EDE6DB]">Kirim foto kerusakan</span>
              <span className="flex items-center justify-between gap-3">
                <span className="font-serif text-[26px] font-semibold leading-tight">Service Furniture</span>
                <Circle />
              </span>
            </Link>

            <Link href="/beranda" className={GLASS}>
              <div className="flex gap-1.5">
                {thumbs.length
                  ? thumbs.map((m, i) => <img key={i} src={m!.url} alt="" className="h-[30px] w-10 rounded-lg object-cover" />)
                  : [0, 1, 2].map((i) => <div key={i} className="ph h-[30px] w-10 rounded-lg opacity-60" />)}
              </div>
              <span className="flex items-center justify-between gap-3">
                <span className="font-serif text-[26px] font-semibold leading-tight">Kenali Kami</span>
                <Circle />
              </span>
            </Link>
          </div>

          <div className="flex flex-wrap justify-between gap-4 text-[13px] text-[#CFC5B8]">
            <span>Tanpa login · Estimasi transparan · Workshop sendiri</span>
            <a href={`https://instagram.com/${settings.instagram}`} target="_blank" rel="noopener noreferrer" className="hover:text-white">@{settings.instagram}</a>
          </div>
        </main>
      </div>
    </div>
  );
}

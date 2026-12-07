import Link from "next/link";

/** Logo Rakit Ruang: dua siku (L) yang saling mengunci. */
export function Mark({ size = 26, light = false }: { size?: number; light?: boolean }) {
  const a = light ? "#F3EDE4" : "#2B2724";
  const b = light ? "#C58B5C" : "#A0673C";
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden>
      <rect width="100" height="14" fill={a} />
      <rect width="14" height="100" fill={a} />
      <rect x="30" y="30" width="70" height="14" fill={b} />
      <rect x="30" y="30" width="14" height="70" fill={b} />
    </svg>
  );
}

export function WaIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M21 11.5a8.5 8.5 0 0 1-12.6 7.4L3 20.5l1.6-5.2A8.5 8.5 0 1 1 21 11.5z" />
    </svg>
  );
}

export function Arrow({ className = "" }: { className?: string }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden className={className}>
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  );
}

/** Header gelap untuk halaman Konsultasi & Service. */
export function FlowHeader({ label, links }: { label: string; links: { href: string; label: string }[] }) {
  return (
    <header className="bg-ink text-cream" style={{ paddingTop: "env(safe-area-inset-top)" }}>
      <div className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-4 px-[5%] py-4">
        <Link href="/" className="flex items-center gap-2.5" aria-label="Rakit Ruang — kembali ke awal">
          <Mark size={23} light />
          <span className="text-base font-extrabold">RAKIT RUANG</span>
          <span className="border-l border-[#443D37] pl-2.5 text-[13px] text-[#B8B2A7]">{label}</span>
        </Link>
        <nav className="flex flex-wrap gap-5">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className="text-sm font-semibold text-[#E7DCCD] hover:text-white">
              {l.label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}

/** Gambar dengan cadangan pola garis bila belum ada foto. */
export function Img({ src, alt = "", className = "", label }: { src: string; alt?: string; className?: string; label?: string }) {
  if (!src)
    return (
      <div className={`ph flex items-end p-2 ${className}`} role="img" aria-label={alt || "Foto menyusul"}>
        {label !== "" && <span className="rounded-full bg-cream px-2 py-0.5 text-[11px] font-semibold text-ink">{label ?? "Foto menyusul"}</span>}
      </div>
    );
  return <img src={src} alt={alt} loading="lazy" decoding="async" className={`block object-cover ${className}`} />;
}

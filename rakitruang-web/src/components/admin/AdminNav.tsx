"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Mark } from "../site";

type Badges = { service: number; lead: number };
const GROUPS = [
  { head: "RINGKASAN", links: [{ href: "/admin", label: "Dashboard", icon: "M3 11.5 12 4l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" }] },
  {
    head: "KATALOG & FOTO",
    links: [
      { href: "/admin/model", label: "Model & Foto", icon: "M4 5h16v14H4zM4 15l4-4 4 4 3-3 5 5" },
      { href: "/admin/katalog", label: "Ruangan & Item", icon: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z" },
      { href: "/admin/material", label: "Material & Harga", icon: "M3 7h18v12H3zM3 11h18M7 15h3" },
      { href: "/admin/portofolio", label: "Portofolio", icon: "M4 7h16v12H4zM9 7V5h6v2" },
      { href: "/admin/situs", label: "Tampilan Situs", icon: "M3 5h18v12H3zM8 21h8M12 17v4" },
    ],
  },
  {
    head: "OPERASIONAL",
    links: [
      { href: "/admin/lead", label: "Lead Konsultasi", icon: "M4 5h16v10H8l-4 4zM8 9h8M8 12h5", badge: "lead" as const },
      { href: "/admin/service", label: "Service", icon: "M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-.6-.6-2.4z", badge: "service" as const },
      { href: "/admin/zona", label: "Zona & Wilayah", icon: "M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11zM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z" },
    ],
  },
];
const ALL = GROUPS.flatMap((g) => g.links);
const MOBILE = ["/admin", "/admin/model", "/admin/lead", "/admin/service"];
const isActive = (path: string, href: string) => (href === "/admin" ? path === "/admin" : path === href || path.startsWith(href + "/"));

function Icon({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className="size-5 shrink-0" aria-hidden>
      <path d={d} />
    </svg>
  );
}
const Badge = ({ n }: { n: number }) => (n > 0 ? <span className="rounded-full bg-[#C9A27A] px-2 py-0.5 text-xs font-extrabold text-adm-ink">{n}</span> : null);

export function AdminNav({ email, badges, logout }: { email: string; badges: Badges; logout: () => Promise<void> }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const moreActive = ALL.filter((l) => !MOBILE.includes(l.href)).some((l) => isActive(path, l.href));

  return (
    <>
      {/* Desktop / iPad landscape */}
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col gap-6 bg-adm-ink px-4 py-6 text-adm-bg lg:flex">
        <Link href="/admin" className="flex items-center gap-2.5 px-2">
          <Mark size={23} light />
          <div className="flex flex-col"><span className="text-[15px] font-extrabold">RAKIT RUANG</span><span className="text-[11px] tracking-[0.14em] text-[#B8B2A7]">PANEL ADMIN</span></div>
        </Link>
        <nav className="flex flex-1 flex-col gap-1 overflow-y-auto">
          {GROUPS.map((g) => (
            <div key={g.head} className="flex flex-col gap-1">
              <span className="px-3 pb-1 pt-3.5 text-[11px] font-bold tracking-[0.16em] text-[#8E887D]">{g.head}</span>
              {g.links.map((l) => {
                const on = isActive(path, l.href);
                return (
                  <Link key={l.href} href={l.href} className={`flex items-center justify-between rounded-[10px] px-3 py-2.5 text-sm ${on ? "bg-[#33312C] font-bold text-white" : "font-medium text-[#CFC9BE] hover:bg-[#2A2926]"}`}>
                    <span className="flex items-center gap-2.5"><Icon d={l.icon} />{l.label}</span>
                    {"badge" in l && l.badge && <Badge n={badges[l.badge]} />}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>
        <div className="flex flex-col gap-2 px-2 text-[13px] text-[#B8B2A7]">
          <span className="truncate" title={email}>{email}</span>
          <Link href="/" target="_blank" className="font-semibold text-[#E7DCCD]">Lihat situs publik →</Link>
          <form action={logout}><button className="underline">Keluar</button></form>
        </div>
      </aside>

      {/* HP & tablet */}
      <header className="sticky top-0 z-30 flex items-center justify-between bg-adm-ink px-4 py-3 text-adm-bg lg:hidden" style={{ paddingTop: "calc(env(safe-area-inset-top) + 0.75rem)" }}>
        <Link href="/admin" className="flex items-center gap-2"><Mark size={22} light /><span className="text-sm font-extrabold">RAKIT RUANG · ADMIN</span></Link>
        <Link href="/" target="_blank" className="text-xs font-semibold text-[#E7DCCD]">Situs →</Link>
      </header>
      <nav className="bottom-safe fixed inset-x-0 bottom-0 z-40 border-t border-adm-line bg-white lg:hidden">
        <div className="mx-auto grid max-w-xl grid-cols-5">
          {MOBILE.map((href) => {
            const l = ALL.find((x) => x.href === href)!;
            const on = isActive(path, href);
            const b = "badge" in l && l.badge ? badges[l.badge] : 0;
            return (
              <Link key={href} href={href} onClick={() => setOpen(false)} className={`relative flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold ${on ? "text-wood-dark" : "text-muted-2"}`}>
                <Icon d={l.icon} /> {l.label.split(" ")[0]}
                {b > 0 && <span className="absolute right-[22%] top-1.5 rounded-full bg-wood-dark px-1.5 text-[10px] font-bold text-white">{b}</span>}
              </Link>
            );
          })}
          <button type="button" onClick={() => setOpen((o) => !o)} className={`flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold ${open || moreActive ? "text-wood-dark" : "text-muted-2"}`}>
            <Icon d="M4 6h16M4 12h16M4 18h16" /> Lainnya
          </button>
        </div>
      </nav>
      {open && (
        <div className="fixed inset-0 z-30 bg-black/30 lg:hidden" onClick={() => setOpen(false)}>
          <div className="absolute inset-x-0 bottom-0 rounded-t-2xl bg-white p-4 pb-24 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="mb-2 truncate px-2 text-xs text-muted-2">{email}</div>
            {ALL.filter((l) => !MOBILE.includes(l.href)).map((l) => (
              <Link key={l.href} href={l.href} onClick={() => setOpen(false)} className={`flex min-h-12 items-center gap-3 rounded-lg px-3 text-sm font-semibold ${isActive(path, l.href) ? "bg-adm-bg text-wood-dark" : "text-adm-ink"}`}>
                <Icon d={l.icon} /> {l.label}
              </Link>
            ))}
            <form action={logout}>
              <button className="flex min-h-12 w-full items-center gap-3 rounded-lg px-3 text-sm font-semibold text-danger">
                <Icon d="M15 12H3m0 0 4-4m-4 4 4 4M13 4h6a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-6" /> Keluar
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}

/** Judul halaman admin. */
export function PageHead({ crumb, title, sub, children }: { crumb: string; title: string; sub?: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="flex flex-col gap-1">
        <span className="text-xs font-bold tracking-[0.16em] text-wood-dark">{crumb}</span>
        <h1 className="text-[26px] font-extrabold sm:text-[28px]">{title}</h1>
        {sub && <span className="max-w-3xl text-sm text-muted-2">{sub}</span>}
      </div>
      {children}
    </div>
  );
}

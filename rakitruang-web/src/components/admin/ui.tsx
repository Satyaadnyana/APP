import Link from "next/link";

export const LEAD_LABEL: Record<string, string> = { baru: "Baru", dihubungi: "Dihubungi", survey: "Survey", penawaran: "Penawaran", deal: "Deal", batal: "Batal" };
export const SVC_LABEL: Record<string, string> = { draft: "Draft", baru: "Baru", dinilai: "Dinilai", dijadwalkan: "Dijadwalkan", dikerjakan: "Dikerjakan", selesai: "Selesai", batal: "Batal" };
export const LEVEL_LABEL: Record<string, string> = { ringan: "Ringan", sedang: "Sedang", berat: "Berat", belum_dinilai: "Belum tahu" };

const PILL: Record<string, string> = {
  baru: "bg-[#FBF0D9] text-[#8A5A00]", draft: "bg-[#F1EBE2] text-muted-2",
  dihubungi: "bg-[#E7EEF8] text-[#2D5A8A]", dinilai: "bg-[#E7EEF8] text-[#2D5A8A]",
  survey: "bg-[#EFE7F8] text-[#5B3A8A]", dijadwalkan: "bg-[#EFE7F8] text-[#5B3A8A]",
  penawaran: "bg-[#F8EDE4] text-wood-deep", dikerjakan: "bg-[#F8EDE4] text-wood-deep",
  deal: "bg-[#E3F1E9] text-wa", selesai: "bg-[#E3F1E9] text-wa", batal: "bg-[#FBEDE7] text-danger",
};
export function Pill({ status, label }: { status: string; label?: string }) {
  return <span className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-extrabold ${PILL[status] ?? "bg-[#F1EBE2]"}`}>{label ?? SVC_LABEL[status] ?? LEAD_LABEL[status] ?? status}</span>;
}

/** Tab filter berbentuk pil (link). */
export function Tabs({ items }: { items: { href: string; label: string; on: boolean }[] }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {items.map((t) => (
        <Link key={t.href} href={t.href} className={`rounded-full px-4 py-2 text-sm font-bold ${t.on ? "bg-adm-ink text-adm-bg" : "border-[1.5px] border-adm-field bg-white text-adm-ink"}`}>{t.label}</Link>
      ))}
    </div>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <div className="a-card p-8 text-center text-sm text-muted-2">{children}</div>;
}

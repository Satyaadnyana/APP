import type { Metadata } from "next";
import ServiceForm from "@/components/ServiceForm";
import { FlowHeader } from "@/components/site";
import { sql } from "@/lib/db";
import { getRegions, getSettings } from "@/lib/queries";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Service Furniture",
  description: "Furnitur rusak? Kirim foto kerusakannya, admin Rakit Ruang kabari biaya dan jadwal lewat WhatsApp.",
};

export default async function ServicePage() {
  const [regions, settings, items] = await Promise.all([
    getRegions(),
    getSettings(),
    sql()<{ id: string; name: string }[]>`select id, name from item_categories where is_active order by sort_order, name`,
  ]);
  return (
    <div className="min-h-dvh bg-cream text-ink">
      <FlowHeader label="Service Furniture" links={[{ href: "/konsultasi", label: "Konsultasi Desain" }, { href: "/beranda", label: "Ke Beranda" }]} />
      <ServiceForm regions={regions} items={[...items]} whatsapp={settings.whatsapp} maxPhotos={settings.maxServicePhotos} />
    </div>
  );
}

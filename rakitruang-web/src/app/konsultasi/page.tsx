import type { Metadata } from "next";
import Konsultasi from "@/components/Konsultasi";
import { FlowHeader } from "@/components/site";
import { getCatalog, getSettings, getSiteMedia } from "@/lib/queries";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Konsultasi Desain",
  description: "Pilih ruangan atau furnitur, model, bahan, dan ukuran. Estimasi biaya langsung keluar, tanpa login.",
};

export default async function KonsultasiPage() {
  const [catalog, settings, media] = await Promise.all([getCatalog(), getSettings(), getSiteMedia()]);
  return (
    <div className="min-h-dvh bg-cream text-ink">
      <FlowHeader label="Konsultasi Desain" links={[{ href: "/service", label: "Service Furniture" }, { href: "/beranda", label: "Ke Beranda" }]} />
      <Konsultasi
        catalog={catalog}
        whatsapp={settings.whatsapp}
        minMeter={settings.minMeter}
        imgRoom={media.konsultasi_ruangan?.url ?? ""}
        imgItem={media.konsultasi_item?.url ?? ""}
      />
    </div>
  );
}

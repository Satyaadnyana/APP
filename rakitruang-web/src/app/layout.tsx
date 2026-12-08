import type { Metadata, Viewport } from "next";
import { Inter, Lora, Plus_Jakarta_Sans } from "next/font/google";
import { SITE_URL } from "@/lib/site";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const lora = Lora({ variable: "--font-lora", subsets: ["latin"], style: ["normal", "italic"], weight: ["500", "600"] });
const jakarta = Plus_Jakarta_Sans({ variable: "--font-jakarta", subsets: ["latin"] });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  alternates: { canonical: "./" },
  openGraph: { type: "website", locale: "id_ID", siteName: "Rakit Ruang", url: "./" },
  title: { default: "Rakit Ruang — Interior Design & Build Jabodetabek", template: "%s · Rakit Ruang" },
  description:
    "Rakit Ruang (PT Cakra Bahtera Sejati): desain & pembuatan kitchen set, lemari, backdrop TV, furnitur custom, dan service furnitur di Jabodetabek. Cek estimasi biaya tanpa login.",
  applicationName: "Rakit Ruang",
  appleWebApp: { capable: true, title: "Rakit Ruang", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#2B2724",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="id" className={`${inter.variable} ${lora.variable} ${jakarta.variable} h-full`}>
      <body className="min-h-full">{children}</body>
    </html>
  );
}

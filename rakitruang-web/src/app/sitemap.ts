import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: `${SITE_URL}/`, changeFrequency: "monthly", priority: 1 },
    { url: `${SITE_URL}/beranda`, changeFrequency: "weekly", priority: 0.9 },
    { url: `${SITE_URL}/konsultasi`, changeFrequency: "weekly", priority: 0.9 },
    { url: `${SITE_URL}/service`, changeFrequency: "monthly", priority: 0.8 },
  ];
}

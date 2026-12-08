import { defineCloudflareConfig } from "@opennextjs/cloudflare";

// Semua halaman dinamis (membaca database setiap dibuka), jadi tidak perlu cache tambahan.
export default defineCloudflareConfig({});

"use client";

import { compressCanvas, type Compressed } from "./image";

/**
 * Ubah PDF jadi gambar per halaman di browser (pdf.js), lalu kompres jadi WebP.
 * Website publik cukup menampilkan gambar — ringan & cepat, tanpa memuat pdf.js.
 */
export async function pdfToPages(
  file: File,
  onProgress: (done: number, total: number) => void,
  maxPages = 80,
): Promise<{ full: Compressed; thumb: Compressed }[]> {
  if (file.type !== "application/pdf" && !/\.pdf$/i.test(file.name)) throw new Error("File harus PDF.");
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();

  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  const doc = await task.promise;
  try {
    const total = doc.numPages;
    if (total > maxPages) throw new Error(`PDF terlalu banyak halaman (${total}). Maksimal ${maxPages}.`);
    const out: { full: Compressed; thumb: Compressed }[] = [];
    for (let i = 1; i <= total; i++) {
      onProgress(i - 1, total);
      const page = await doc.getPage(i);
      const base = page.getViewport({ scale: 1 });
      // Sisi terpanjang ±2000 px: tajam di layar besar, tetap hemat kuota.
      const viewport = page.getViewport({ scale: 2000 / Math.max(base.width, base.height) });
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(viewport.width);
      canvas.height = Math.round(viewport.height);
      await page.render({ canvas, viewport }).promise;
      out.push(await compressCanvas(canvas));
      page.cleanup();
      canvas.width = canvas.height = 0;
    }
    onProgress(total, total);
    return out;
  } finally {
    await task.destroy();
  }
}

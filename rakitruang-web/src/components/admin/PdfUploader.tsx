"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ensurePortfolioDoc } from "@/lib/actions/admin";
import { adminAttach, adminUploadSlots } from "@/lib/actions/uploads";
import { uploadPair } from "@/lib/image";
import { pdfToPages } from "@/lib/pdf";
import { PORTFOLIO_MAX_PAGES } from "@/lib/portfolio";

/**
 * Upload PDF portofolio: setiap halaman diubah jadi gambar di browser,
 * diupload ke Storage, lalu menggantikan seluruh halaman lama.
 */
export function PdfUploader({ hasPages }: { hasPages: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState("");
  const [pct, setPct] = useState(0);
  const [error, setError] = useState("");

  const onChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError("");
    try {
      setBusy("Membaca PDF…");
      setPct(0);
      // 0–60%: ubah halaman jadi gambar, 60–95%: upload, sisanya simpan.
      const pages = await pdfToPages(file, (d, t) => {
        setBusy(`Memproses halaman ${Math.min(d + 1, t)}/${t}…`);
        setPct(Math.round((d / t) * 60));
      }, PORTFOLIO_MAX_PAGES);
      if (!pages.length) throw new Error("PDF kosong.");

      const doc = await ensurePortfolioDoc();
      if (!doc.ok) throw new Error(doc.error);
      const slots = await adminUploadSlots("portfolio_pdf", doc.id, pages.length, pages[0].full.ext as "webp" | "jpg");
      if (!slots.ok) throw new Error(slots.error);

      const up = [];
      for (let i = 0; i < pages.length; i++) {
        setBusy(`Upload halaman ${i + 1}/${pages.length}…`);
        setPct(60 + Math.round((i / pages.length) * 35));
        up.push(await uploadPair(slots.slots[i], pages[i]));
      }
      setBusy("Menyimpan…");
      setPct(97);
      const res = await adminAttach("portfolio_pdf", doc.id, up);
      if (!res.ok) throw new Error(res.error);
      setPct(100);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload gagal.");
    } finally {
      setBusy("");
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <label className={`a-btn relative self-start ${busy ? "pointer-events-none opacity-80" : "cursor-pointer"}`} aria-busy={!!busy}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M12 16V4M7 9l5-5 5 5" /><path d="M4 16v4h16v-4" /></svg>
        {busy || (hasPages ? "Ganti dengan PDF baru" : "Upload PDF portofolio")}
        <input type="file" accept="application/pdf,.pdf" onChange={onChange} disabled={!!busy} className="absolute h-px w-px overflow-hidden opacity-0" />
      </label>
      {busy && (
        <div className="h-2 w-full max-w-md overflow-hidden rounded-full bg-adm-bg" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
          <div className="h-full rounded-full bg-wood-dark transition-[width] duration-300" style={{ width: `${pct}%` }} />
        </div>
      )}
      {busy && <span className="text-xs text-muted-2">Jangan tutup halaman ini sampai selesai.</span>}
      {error && <span role="alert" className="text-sm font-semibold text-danger">{error}</span>}
    </div>
  );
}

import type { Metadata } from "next";
import { PageHead } from "@/components/admin/AdminNav";
import { ActionForm, DeleteButton, SubmitButton } from "@/components/admin/forms";
import { PdfUploader } from "@/components/admin/PdfUploader";
import { deleteProject, renamePortfolio } from "@/lib/actions/admin";
import { requireAdmin } from "@/lib/auth";
import { sql } from "@/lib/db";
import { mediaUrl } from "@/lib/media";
import { PORTFOLIO_SLUG } from "@/lib/portfolio";

export const metadata: Metadata = { title: "Portofolio" };

export default async function PortofolioPage() {
  await requireAdmin();
  const db = sql();
  const [doc] = await db<{ id: string; title: string; completed_at: string | null }[]>`
    select id, title, completed_at::text from projects where slug = ${PORTFOLIO_SLUG}`;
  const pages = doc
    ? await db<{ id: string; storage_path: string; thumb_path: string | null }[]>`
        select id, storage_path, thumb_path from project_images where project_id = ${doc.id} order by sort_order, id`
    : [];
  const updated = doc?.completed_at
    ? new Date(doc.completed_at).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" })
    : null;

  return (
    <>
      <PageHead crumb="KATALOG & FOTO" title="Portofolio"
        sub="Upload file PDF portofolio. Setiap halaman otomatis diubah jadi gambar dan tampil di Beranda › Portofolio, bisa digeser per halaman. PDF baru menggantikan yang lama." />

      <div className="a-card flex flex-col gap-5 p-5 sm:p-[22px]">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex flex-col gap-1">
            <span className="text-base font-extrabold">{pages.length ? `${pages.length} halaman tampil di website` : "Belum ada PDF"}</span>
            {updated && pages.length > 0 && <span className="text-sm text-muted-2">Terakhir diperbarui {updated}</span>}
          </div>
          <PdfUploader hasPages={pages.length > 0} />
        </div>

        {doc && (
          <ActionForm action={renamePortfolio} key={doc.id}>
            <div className="flex flex-wrap items-end gap-3">
              <label className="lbl flex-[1_1_280px] text-[13px]">Judul (tampil di atas portofolio)
                <input name="title" defaultValue={doc.title} required maxLength={120} className="field-sm py-2.5" />
              </label>
              <SubmitButton>Simpan judul</SubmitButton>
            </div>
          </ActionForm>
        )}

        {pages.length > 0 && (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(min(170px,100%),1fr))] gap-3.5 border-t border-[#EFEAE2] pt-4">
            {pages.map((g, i) => (
              <a key={g.id} href={mediaUrl(g.storage_path, "portfolio")} target="_blank" rel="noopener noreferrer"
                className="group flex flex-col overflow-hidden rounded-[12px] border-[1.5px] border-adm-line bg-[#FBFAF7]">
                <img src={mediaUrl(g.thumb_path ?? g.storage_path, "portfolio")} alt={`Halaman ${i + 1}`} loading="lazy"
                  className="block aspect-[1.414/1] w-full object-contain transition group-hover:opacity-90" />
                <span className="px-2.5 py-1.5 text-xs font-bold text-muted-2">Halaman {i + 1}</span>
              </a>
            ))}
          </div>
        )}

        {doc && pages.length > 0 && (
          <div className="border-t border-[#EFEAE2] pt-3">
            <DeleteButton action={deleteProject} fields={{ id: doc.id }} label="Hapus portofolio" title="Hapus portofolio PDF?"
              description="Semua halaman dihapus dari website dan penyimpanan." />
          </div>
        )}
      </div>
    </>
  );
}

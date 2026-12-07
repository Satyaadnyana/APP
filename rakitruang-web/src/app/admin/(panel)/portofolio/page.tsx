import type { Metadata } from "next";
import Link from "next/link";
import { PageHead } from "@/components/admin/AdminNav";
import { ActionForm, DeleteButton, MiniAction, SubmitButton } from "@/components/admin/forms";
import { PhotoUploader } from "@/components/admin/PhotoUploader";
import { Empty } from "@/components/admin/ui";
import { Img } from "@/components/site";
import { createProject, deleteProject, deleteProjectPhoto, saveProject, setProjectCover } from "@/lib/actions/admin";
import { requireAdmin } from "@/lib/auth";
import { sql } from "@/lib/db";
import { isUuid } from "@/lib/form";
import { mediaUrl } from "@/lib/media";

export const metadata: Metadata = { title: "Portofolio" };

export default async function PortofolioPage({ searchParams }: PageProps<"/admin/portofolio">) {
  await requireAdmin();
  const sp = await searchParams;
  const db = sql();
  const [projects, rooms] = await Promise.all([
    db<{ id: string; title: string; location: string | null; room_id: string | null; description: string | null; cover_path: string | null;
      completed_at: string | null; is_published: boolean; sort_order: number }[]>`
      select id, title, location, room_id, description, cover_path, completed_at, is_published, sort_order from projects order by sort_order, created_at`,
    db<{ id: string; name: string }[]>`select id, name from rooms order by sort_order, name`,
  ]);
  const sel = projects.find((p) => p.id === (typeof sp.id === "string" && isUuid(sp.id) ? sp.id : projects[0]?.id)) ?? null;
  const photos = sel
    ? await db<{ id: string; storage_path: string; thumb_path: string | null; alt: string | null }[]>`
        select id, storage_path, thumb_path, alt from project_images where project_id = ${sel.id} order by sort_order, id`
    : [];

  return (
    <>
      <PageHead crumb="KATALOG & FOTO" title="Portofolio" sub="Proyek yang tampil di Beranda › Portofolio. Proyek pertama tampil besar; urutkan dengan kolom Urutan." />
      <div className="flex flex-wrap gap-2">
        {projects.map((p) => (
          <Link key={p.id} href={`/admin/portofolio?id=${p.id}`}
            className={`rounded-full px-4 py-2 text-sm font-bold ${p.id === sel?.id ? "bg-adm-ink text-adm-bg" : "border-[1.5px] border-adm-field bg-white"} ${p.is_published ? "" : "italic"}`}>
            {p.title}{p.is_published ? "" : " (draft)"}
          </Link>
        ))}
        <form action={createProject}><button className="rounded-full border-[1.5px] border-dashed border-[#C9BBA6] px-4 py-2 text-sm font-bold text-wood-deep">+ Proyek baru</button></form>
      </div>

      {sel ? (
        <div className="a-card flex flex-col gap-4 p-5 sm:p-[22px]">
          <ActionForm action={saveProject} key={sel.id}>
            <input type="hidden" name="id" value={sel.id} />
            <div className="grid grid-cols-[repeat(auto-fit,minmax(min(220px,100%),1fr))] gap-3">
              <label className="lbl text-[13px]">Judul proyek<input name="title" defaultValue={sel.title} required className="field-sm py-2.5" /></label>
              <label className="lbl text-[13px]">Lokasi<input name="location" defaultValue={sel.location ?? ""} placeholder="mis. Cibinong, Kab. Bogor" className="field-sm py-2.5" /></label>
              <label className="lbl text-[13px]">Ruangan
                <select name="room_id" defaultValue={sel.room_id ?? ""} className="field-sm py-2.5">
                  <option value="">—</option>
                  {rooms.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
                </select>
              </label>
              <label className="lbl text-[13px]">Selesai (tanggal)<input name="completed_at" type="date" defaultValue={sel.completed_at ?? ""} className="field-sm py-2.5" /></label>
              <label className="lbl text-[13px]">Urutan<input name="sort_order" type="number" defaultValue={sel.sort_order} className="field-sm py-2.5" /></label>
            </div>
            <label className="lbl text-[13px]">Keterangan (item · bahan · estimasi)
              <input name="description" defaultValue={sel.description ?? ""} placeholder="mis. Wallpanel, credenza, lemari display & meja · Multiplek" className="field-sm py-2.5" />
            </label>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="inline-flex cursor-pointer items-center gap-2.5 text-sm font-semibold">
                <input type="checkbox" name="is_published" defaultChecked={sel.is_published} className="size-5 accent-wood-dark" /> Tampilkan di Beranda › Portofolio
              </label>
              <SubmitButton>Simpan proyek</SubmitButton>
            </div>
          </ActionForm>
          <span className="border-t border-[#EFEAE2] pt-3.5 text-base font-extrabold">Foto proyek ({photos.length})</span>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(min(190px,100%),1fr))] gap-3.5">
            {photos.map((g, i) => {
              const isCover = sel.cover_path === (g.thumb_path ?? g.storage_path) || sel.cover_path === g.storage_path;
              return (
                <div key={g.id} className="flex flex-col overflow-hidden rounded-[14px] border-[1.5px] border-adm-line">
                  <div className="relative">
                    <a href={mediaUrl(g.storage_path, "portfolio")} target="_blank" rel="noopener noreferrer"><Img src={mediaUrl(g.thumb_path ?? g.storage_path, "portfolio")} alt={g.alt ?? ""} className="aspect-[4/3] w-full" /></a>
                    {isCover && <span className="absolute left-2 top-2 rounded-full bg-wood-dark px-2.5 py-0.5 text-[11px] font-extrabold text-white">COVER</span>}
                  </div>
                  <div className="flex flex-wrap gap-1.5 p-2.5">
                    {!isCover && <MiniAction action={setProjectCover} fields={{ image_id: g.id }} className="a-chip flex-auto">Jadikan cover</MiniAction>}
                    <DeleteButton action={deleteProjectPhoto} fields={{ image_id: g.id }} className="a-chip-danger" title={`Hapus foto ${i + 1}?`} description="Foto dihapus dari website dan dari penyimpanan." />
                  </div>
                </div>
              );
            })}
            <PhotoUploader kind="project" ownerId={sel.id} multiple max={20}
              className="flex min-h-[170px] flex-col items-center justify-center gap-2 rounded-[14px] border-2 border-dashed border-[#C9BBA6] bg-[#FBFAF7] p-3 text-center text-sm font-bold text-wood-deep">
              <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M12 16V4M7 9l5-5 5 5" /><path d="M4 16v4h16v-4" /></svg>
              Upload foto proyek
            </PhotoUploader>
          </div>
          <div className="border-t border-[#EFEAE2] pt-3">
            <DeleteButton action={deleteProject} fields={{ id: sel.id }} label="Hapus proyek" title={`Hapus proyek "${sel.title}"?`} description="Proyek dan semua fotonya dihapus." />
          </div>
        </div>
      ) : (
        <Empty>Belum ada proyek portofolio. Klik “+ Proyek baru”.</Empty>
      )}
    </>
  );
}

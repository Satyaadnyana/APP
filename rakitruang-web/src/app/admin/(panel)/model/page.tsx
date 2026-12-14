import type { Metadata } from "next";
import Link from "next/link";
import { PageHead } from "@/components/admin/AdminNav";
import { ActionForm, DeleteButton, MiniAction, SubmitButton } from "@/components/admin/forms";
import { PhotoUploader } from "@/components/admin/PhotoUploader";
import { Empty } from "@/components/admin/ui";
import { Img } from "@/components/site";
import { createModel, deleteModel, deleteModelPhoto, moveModelPhoto, saveModel, saveModelPhoto, setModelCover } from "@/lib/actions/admin";
import { requireAdmin } from "@/lib/auth";
import { sql } from "@/lib/db";
import { isUuid } from "@/lib/form";
import { mediaUrl } from "@/lib/media";

import { STYLE_SUGGESTIONS } from "@/lib/styles";
export const metadata: Metadata = { title: "Model & Foto" };
const MAX_PHOTOS = 12;

export default async function ModelPage({ searchParams }: PageProps<"/admin/model">) {
  await requireAdmin();
  const sp = await searchParams;
  const roomFilter = typeof sp.room === "string" ? sp.room : "all";
  const db = sql();
  const [models, rooms, items] = await Promise.all([
    db<{ id: string; name: string; room_id: string | null; is_active: boolean; style: string | null; count: number; thumb: string | null; items: string | null }[]>`
      select m.id, m.name, m.room_id, m.is_active, m.style,
             (select count(*) from design_model_images i where i.model_id = m.id)::int as count,
             (select coalesce(thumb_path, storage_path) from design_model_images i where i.model_id = m.id order by is_cover desc, sort_order limit 1) as thumb,
             (select string_agg(c.name, ', ' order by mi.sort_order) from design_model_items mi join item_categories c on c.id = mi.item_category_id where mi.model_id = m.id) as items
      from design_models m order by m.sort_order, m.created_at`,
    db<{ id: string; name: string }[]>`select id, name from rooms order by sort_order, name`,
    db<{ id: string; name: string; is_active: boolean }[]>`select id, name, is_active from item_categories order by sort_order, name`,
  ]);
  const usedStyles = models.map((m) => m.style).filter((x): x is string => !!x);
  const shown = models.filter((m) => roomFilter === "all" || (roomFilter === "none" ? !m.room_id : m.room_id === roomFilter));
  const selId = typeof sp.id === "string" && isUuid(sp.id) ? sp.id : shown[0]?.id;
  const sel = models.find((m) => m.id === selId) ?? null;

  const [detail] = sel ? await db<{ description: string | null; sort_order: number }[]>`select description, sort_order from design_models where id = ${sel.id}` : [];
  const selItems = sel ? (await db<{ item_category_id: string }[]>`select item_category_id from design_model_items where model_id = ${sel.id}`).map((x) => x.item_category_id) : [];
  const photos = sel
    ? await db<{ id: string; storage_path: string; thumb_path: string | null; alt: string | null; item_category_id: string | null; is_cover: boolean }[]>`
        select id, storage_path, thumb_path, alt, item_category_id, is_cover from design_model_images where model_id = ${sel.id} order by sort_order, id`
    : [];
  const tagOptions = items.filter((i) => selItems.includes(i.id));
  const roomName = (id: string | null) => rooms.find((r) => r.id === id)?.name ?? "Per item saja";
  const q = (o: Record<string, string>) => "/admin/model?" + new URLSearchParams({ ...(roomFilter !== "all" ? { room: roomFilter } : {}), ...o }).toString();

  return (
    <>
      <PageHead crumb="KATALOG & FOTO" title="Model & Foto" sub="1 model = 1 set desain (satu proyek/konsep). Fotonya jadi slide di Konsultasi › Pilihanmu. Model baru bisa tampil di website setelah punya minimal 1 foto." />
      <div className="flex flex-wrap items-center gap-2">
        {[{ id: "all", name: `Semua (${models.length})` }, ...rooms.map((r) => ({ id: r.id, name: `${r.name} (${models.filter((m) => m.room_id === r.id).length})` })), { id: "none", name: `Tanpa ruangan (${models.filter((m) => !m.room_id).length})` }].map((f) => (
          <Link key={f.id} href={f.id === "all" ? "/admin/model" : `/admin/model?room=${f.id}`}
            className={`rounded-full px-4 py-2 text-sm font-bold ${roomFilter === f.id ? "bg-adm-ink text-adm-bg" : "border-[1.5px] border-adm-field bg-white"}`}>{f.name}</Link>
        ))}
      </div>

      <div className="flex flex-wrap items-start gap-5">
        <div className="flex flex-[1_1_300px] flex-col gap-2.5">
          <form action={createModel}><button className="a-btn-dark w-full justify-start">+ Tambah model baru</button></form>
          {shown.map((m) => (
            <Link key={m.id} href={q({ id: m.id })}
              className={`flex items-center gap-3 rounded-[14px] p-2.5 ${m.id === selId ? "border-2 border-wood-dark bg-[#FBF6EF]" : "border border-adm-line bg-white"}`}>
              <Img src={mediaUrl(m.thumb)} className="h-12 w-16 flex-none rounded-lg" label="" />
              <div className="flex min-w-0 flex-col gap-0.5">
                <span className="text-sm font-bold">{m.name}</span>
                <span className="truncate text-xs text-muted-2">{roomName(m.room_id)} · {m.count} foto{m.is_active ? "" : " · disembunyikan"}</span>
              </div>
            </Link>
          ))}
          {!shown.length && <Empty>Belum ada model di filter ini.</Empty>}
        </div>

        {sel && (
          <div className="a-card flex min-w-0 flex-[999_1_460px] flex-col gap-[18px] p-5 sm:p-[22px]">
            <ActionForm action={saveModel} key={sel.id}>
              <input type="hidden" name="id" value={sel.id} />
              <div className="grid grid-cols-[repeat(auto-fit,minmax(min(200px,100%),1fr))] gap-3">
                <label className="lbl text-[13px]">Nama model
                  <input name="name" defaultValue={sel.name} required className="field-sm py-2.5" />
                </label>
                <label className="lbl text-[13px]">Ruangan (jalur Per Ruangan)
                  <select name="room_id" defaultValue={sel.room_id ?? ""} className="field-sm py-2.5">
                    <option value="">— Per item saja —</option>
                    {rooms.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
                  </select>
                </label>
                <label className="lbl text-[13px]">Gaya
                  <input name="style" defaultValue={sel.style ?? ""} list="style-suggestions" maxLength={60} placeholder="Ketik gaya, mis. Japandi" autoComplete="off" className="field-sm py-2.5" />
                  <datalist id="style-suggestions">
                    {[...new Set([...usedStyles, ...STYLE_SUGGESTIONS])].map((s) => <option key={s} value={s} />)}
                  </datalist>
                </label>
                <label className="lbl text-[13px]">Urutan
                  <input name="sort_order" type="number" defaultValue={detail?.sort_order ?? 0} className="field-sm py-2.5" />
                </label>
              </div>
              <label className="lbl text-[13px]">Deskripsi (opsional)
                <textarea name="description" defaultValue={detail?.description ?? ""} rows={3} maxLength={1000} placeholder="Tampil di halaman Konsultasi saat model ini dilihat / dipilih" className="field-sm py-2.5" />
              </label>
              <fieldset className="flex flex-col gap-2">
                <legend className="mb-2 text-[13px] font-semibold">Item dalam set ini <span className="font-medium text-muted-2">— model ini juga muncul saat customer memilih item tersebut di jalur Per Item</span></legend>
                <div className="flex flex-wrap gap-1.5">
                  {items.map((i) => (
                    <label key={i.id} className="cursor-pointer">
                      <input type="checkbox" name="items" value={i.id} defaultChecked={selItems.includes(i.id)} className="peer sr-only" />
                      <span className="inline-block rounded-full border-[1.5px] border-adm-field bg-white px-3 py-1.5 text-[13px] font-semibold peer-checked:border-wood-dark peer-checked:bg-wood-dark peer-checked:text-white peer-focus-visible:outline-2 peer-focus-visible:outline-accent">
                        {i.name}{i.is_active ? "" : " (nonaktif)"}
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>
              <label className="inline-flex cursor-pointer items-center gap-2.5 text-sm font-semibold">
                <input type="checkbox" name="is_active" defaultChecked={sel.is_active} className="size-5 accent-wood-dark" />
                Tampilkan di website <span className="font-medium text-muted-2">(butuh minimal 1 foto)</span>
              </label>
              <div className="flex justify-end"><SubmitButton>Simpan perubahan</SubmitButton></div>
            </ActionForm>

            <div className="flex flex-col gap-0.5 border-t border-[#EFEAE2] pt-4">
              <span className="text-base font-extrabold">Foto model ({photos.length}/{MAX_PHOTOS})</span>
              <span className="text-[13px] text-muted-2">Foto pertama = cover. Tandai item yang terlihat di tiap foto supaya foto itu jadi cover saat customer memilih item tersebut. Rasio 4:3. Simpan dulu pilihan item set di atas sebelum menandai foto.</span>
            </div>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(min(190px,100%),1fr))] gap-3.5">
              {photos.map((g, i) => (
                <div key={g.id} className="flex flex-col overflow-hidden rounded-[14px] border-[1.5px] border-adm-line bg-white">
                  <div className="relative">
                    <a href={mediaUrl(g.storage_path)} target="_blank" rel="noopener noreferrer"><Img src={mediaUrl(g.thumb_path ?? g.storage_path)} alt={g.alt ?? ""} className="aspect-[4/3] w-full" /></a>
                    {g.is_cover && <span className="absolute left-2 top-2 rounded-full bg-wood-dark px-2.5 py-0.5 text-[11px] font-extrabold text-white">COVER</span>}
                  </div>
                  <div className="flex flex-col gap-2 p-2.5">
                    <ActionForm action={saveModelPhoto} className="flex flex-col gap-2">
                      <input type="hidden" name="id" value={g.id} />
                      <input name="alt" defaultValue={g.alt ?? ""} placeholder="Deskripsi foto (alt)" aria-label={`Deskripsi foto ${i + 1}`} className="field-sm text-[13px]" />
                      <label className="flex flex-col gap-1 text-xs font-semibold text-muted-2">Foto ini menampilkan
                        <select name="item_category_id" defaultValue={g.item_category_id ?? ""} className="field-sm text-[13px]">
                          <option value="">Keseluruhan set</option>
                          {tagOptions.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
                        </select>
                      </label>
                      <SubmitButton className="a-chip" pendingText="…">Simpan keterangan</SubmitButton>
                    </ActionForm>
                    <div className="flex flex-wrap gap-1.5">
                      {!g.is_cover && <MiniAction action={setModelCover} fields={{ id: g.id }} className="a-chip flex-auto">Jadikan cover</MiniAction>}
                      <MiniAction action={moveModelPhoto} fields={{ id: g.id, dir: "left" }} disabled={i === 0}>←</MiniAction>
                      <MiniAction action={moveModelPhoto} fields={{ id: g.id, dir: "right" }} disabled={i === photos.length - 1}>→</MiniAction>
                      <DeleteButton action={deleteModelPhoto} fields={{ id: g.id }} className="a-chip-danger" title="Hapus foto ini?" description="Foto dihapus dari website dan dari penyimpanan." />
                    </div>
                  </div>
                </div>
              ))}
              {photos.length < MAX_PHOTOS && (
                <PhotoUploader kind="model" ownerId={sel.id} multiple max={MAX_PHOTOS - photos.length}
                  className="flex min-h-[200px] flex-col items-center justify-center gap-2 rounded-[14px] border-2 border-dashed border-[#C9BBA6] bg-[#FBFAF7] p-3 text-center text-sm font-bold text-wood-deep">
                  <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M12 16V4M7 9l5-5 5 5" /><path d="M4 16v4h16v-4" /></svg>
                  Upload foto
                  <span className="text-xs font-medium text-muted-2">JPG/PNG/HEIC, otomatis dikompres</span>
                </PhotoUploader>
              )}
            </div>
            <div className="flex justify-between border-t border-[#EFEAE2] pt-4">
              <DeleteButton action={deleteModel} fields={{ id: sel.id }} label="Hapus model" title={`Hapus model "${sel.name}"?`} description="Model dan semua fotonya dihapus. Lead lama yang memilih model ini tetap menyimpan namanya." />
            </div>
          </div>
        )}
        {!sel && <Empty>Belum ada model. Klik “Tambah model baru”.</Empty>}
      </div>
    </>
  );
}

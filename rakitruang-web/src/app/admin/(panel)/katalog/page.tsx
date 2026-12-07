import type { Metadata } from "next";
import { PageHead } from "@/components/admin/AdminNav";
import { ActionForm, DeleteButton, SubmitButton } from "@/components/admin/forms";
import { PhotoUploader } from "@/components/admin/PhotoUploader";
import { Img } from "@/components/site";
import { createItem, createRoom, deleteItem, deleteRoom, saveItem, saveRoom } from "@/lib/actions/admin";
import { requireAdmin } from "@/lib/auth";
import { sql } from "@/lib/db";
import { rp } from "@/lib/format";
import { mediaUrl } from "@/lib/media";

export const metadata: Metadata = { title: "Ruangan & Item" };

export default async function KatalogPage() {
  await requireAdmin();
  const db = sql();
  const [rooms, roomItems, items, matrix] = await Promise.all([
    db<{ id: string; name: string; cover_path: string | null; cover_alt: string | null; is_active: boolean; sort_order: number }[]>`
      select id, name, cover_path, cover_alt, is_active, sort_order from rooms order by sort_order, name`,
    db<{ room_id: string; item_category_id: string }[]>`select room_id, item_category_id from room_item_categories`,
    db<{ id: string; name: string; cover_path: string | null; is_active: boolean; pricing_method: string; has_inner_lining: boolean;
      default_length_cm: number | null; default_width_cm: number | null; default_height_cm: number | null; description: string | null; sort_order: number }[]>`
      select id, name, cover_path, is_active, pricing_method, has_inner_lining, default_length_cm, default_width_cm, default_height_cm, description, sort_order
      from item_categories order by sort_order, name`,
    db<{ item_category_id: string; material_name: string; unit_price: number | null; price_source: string | null }[]>`
      select item_category_id, material_name, unit_price, price_source from price_matrix where unit_price is not null order by material_name`,
  ]);

  return (
    <>
      <PageHead crumb="KATALOG & FOTO" title="Ruangan & Item" sub="Kartu yang tampil di Konsultasi. Perubahan langsung dipakai website. Kartu nonaktif disembunyikan dari website." />

      <Group title="Ruangan" desc="Muncul di Konsultasi › Per Ruangan. Pilih item apa saja yang termasuk paket ruangan ini (dipakai untuk estimasi). Foto rasio 4:3." action={createRoom} addLabel="+ Tambah ruangan">
        {rooms.map((r) => {
          const mine = roomItems.filter((x) => x.room_id === r.id).map((x) => x.item_category_id);
          return (
            <div key={r.id} className={`flex flex-col overflow-hidden rounded-2xl border bg-white ${r.is_active ? "border-adm-line" : "border-dashed border-[#C9BBA6] opacity-90"}`}>
              <Img src={mediaUrl(r.cover_path)} alt={r.cover_alt ?? ""} className="aspect-[4/3] w-full" label="Belum ada foto" />
              <div className="flex flex-col gap-2 p-3">
                <PhotoUploader kind="room" ownerId={r.id} className="block rounded-lg bg-adm-bg p-2 text-center text-[13px] font-bold text-wood-deep">{r.cover_path ? "Ganti foto" : "Upload foto"}</PhotoUploader>
                <ActionForm action={saveRoom} className="flex flex-col gap-2">
                  <input type="hidden" name="id" value={r.id} />
                  <input name="name" defaultValue={r.name} required aria-label="Nama ruangan" className="field-sm font-bold" />
                  <input name="cover_alt" defaultValue={r.cover_alt ?? ""} placeholder="Deskripsi foto (alt)" className="field-sm text-[13px]" />
                  <div className="flex items-center justify-between gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-body">
                      <input type="checkbox" name="is_active" defaultChecked={r.is_active} className="size-[18px] accent-wood-dark" /> Tampil di website
                    </label>
                    <label className="flex items-center gap-1 text-xs text-muted-2">Urutan <input name="sort_order" type="number" defaultValue={r.sort_order} className="field-sm w-16 px-2 py-1" /></label>
                  </div>
                  <fieldset className="flex flex-col gap-1.5 border-t border-[#EFEAE2] pt-2.5">
                    <legend className="sr-only">Item dalam paket</legend>
                    <span className="text-xs font-semibold text-body">Item dalam paket ruangan ({mine.length})</span>
                    <div className="flex flex-wrap gap-1">
                      {items.map((i) => (
                        <label key={i.id} className="cursor-pointer">
                          <input type="checkbox" name="items" value={i.id} defaultChecked={mine.includes(i.id)} className="peer sr-only" />
                          <span className="inline-block rounded-full border-[1.5px] border-adm-field px-2.5 py-1 text-xs font-semibold peer-checked:border-wood-dark peer-checked:bg-wood-dark peer-checked:text-white peer-focus-visible:outline-2 peer-focus-visible:outline-accent">{i.name}</span>
                        </label>
                      ))}
                    </div>
                  </fieldset>
                  <SubmitButton className="a-chip bg-adm-ink py-2.5 text-adm-bg hover:bg-black">Simpan</SubmitButton>
                </ActionForm>
                <DeleteButton action={deleteRoom} fields={{ id: r.id }} className="self-start py-1 text-xs font-bold text-danger" title={`Hapus ruangan "${r.name}"?`} description="Model yang memakai ruangan ini tetap ada, hanya tidak lagi muncul di jalur Per Ruangan." />
              </div>
            </div>
          );
        })}
      </Group>

      <Group title="Jenis item" desc='Foto kartu, cara hitung, ukuran default, dan lapisan dalam tiap item. Potongan "tanpa lapisan dalam" diambil dari menu Material & Harga.' action={createItem} addLabel="+ Tambah item">
        {items.map((it) => {
          const prices = matrix.filter((p) => p.item_category_id === it.id);
          return (
            <div key={it.id} className={`flex flex-col overflow-hidden rounded-2xl border bg-white ${it.is_active ? "border-adm-line" : "border-dashed border-[#C9BBA6]"}`}>
              <Img src={mediaUrl(it.cover_path)} className="aspect-[4/3] w-full" label="Belum ada foto" />
              <div className="flex flex-col gap-2 p-3">
                <PhotoUploader kind="item" ownerId={it.id} className="block rounded-lg bg-adm-bg p-2 text-center text-[13px] font-bold text-wood-deep">{it.cover_path ? "Ganti foto" : "Upload foto"}</PhotoUploader>
                <ActionForm action={saveItem} className="flex flex-col gap-2.5">
                  <input type="hidden" name="id" value={it.id} />
                  <input name="name" defaultValue={it.name} required aria-label="Nama item" className="field-sm font-bold" />
                  <div className="flex items-center justify-between gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-body">
                      <input type="checkbox" name="is_active" defaultChecked={it.is_active} className="size-[18px] accent-wood-dark" /> Tampil di website
                    </label>
                    <label className="flex items-center gap-1 text-xs text-muted-2">Urutan <input name="sort_order" type="number" defaultValue={it.sort_order} className="field-sm w-16 px-2 py-1" /></label>
                  </div>
                  <div className="flex flex-col gap-1 border-t border-[#EFEAE2] pt-2.5">
                    <span className="text-xs font-semibold text-body">Ukuran default (cm) — terisi otomatis di estimasi</span>
                    <div className="grid grid-cols-3 gap-1.5">
                      {([["p", "Panjang", it.default_length_cm], ["l", "Lebar", it.default_width_cm], ["t", "Tinggi", it.default_height_cm]] as const).map(([k, l, v]) => (
                        <label key={k} className="flex flex-col gap-0.5 text-[11px] font-bold text-muted-2">{l}
                          <input name={k} type="number" min={0} defaultValue={v ?? ""} className="field-sm px-2 py-1.5 text-[13px]" />
                        </label>
                      ))}
                    </div>
                  </div>
                  <label className="flex flex-col gap-1 text-xs font-semibold text-body">Lapisan dalam
                    <select name="lining" defaultValue={it.has_inner_lining ? "pvc" : "none"} className="field-sm text-[13px]">
                      <option value="pvc">Pakai lapisan dalam (PVC sheet)</option>
                      <option value="none">Tanpa lapisan dalam (dapat potongan)</option>
                    </select>
                  </label>
                  <label className="flex flex-col gap-1 text-xs font-semibold text-body">Cara hitung
                    <select name="pricing_method" defaultValue={it.pricing_method} className="field-sm text-[13px]">
                      <option value="per_meter_lari">Per meter lari (sisi terpanjang)</option>
                      <option value="per_meter_persegi">Per m² (2 sisi terpanjang)</option>
                      <option value="per_unit">Per unit</option>
                    </select>
                  </label>
                  <div className="flex flex-col gap-1 rounded-lg bg-[#F8F5F0] px-2.5 py-2">
                    <span className="text-[11px] font-bold tracking-[0.08em] text-wood-dark">HARGA DI WEBSITE</span>
                    {prices.map((p) => (
                      <div key={p.material_name} className="flex flex-wrap justify-between gap-2 text-xs">
                        <span className="text-body">{p.material_name}</span>
                        <span className="text-right font-bold">{rp(p.unit_price!)} {p.price_source === "khusus" && <span className="font-medium text-[#8A5A00]">khusus</span>}</span>
                      </div>
                    ))}
                    {!prices.length && <span className="text-xs text-muted-2">Belum ada material berharga</span>}
                  </div>
                  <SubmitButton className="a-chip bg-adm-ink py-2.5 text-adm-bg hover:bg-black">Simpan</SubmitButton>
                </ActionForm>
                <DeleteButton action={deleteItem} fields={{ id: it.id }} className="self-start py-1 text-xs font-bold text-danger" title={`Hapus item "${it.name}"?`} description="Item yang masih dipakai model desain tidak bisa dihapus; cukup nonaktifkan. Lead lama tetap menyimpan nama item." />
              </div>
            </div>
          );
        })}
      </Group>
    </>
  );
}

function Group({ title, desc, action, addLabel, children }: { title: string; desc: string; action: () => Promise<void>; addLabel: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex max-w-[760px] flex-col gap-0.5">
          <h2 className="text-lg font-extrabold">{title}</h2>
          <span className="text-[13px] leading-normal text-muted-2">{desc}</span>
        </div>
        <form action={action}><button className="rounded-full bg-adm-ink px-4 py-2.5 text-sm font-bold text-adm-bg">{addLabel}</button></form>
      </div>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(min(240px,100%),1fr))] items-start gap-3.5">{children}</div>
    </section>
  );
}

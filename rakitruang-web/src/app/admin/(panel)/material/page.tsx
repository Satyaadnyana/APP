import type { Metadata } from "next";
import { PageHead } from "@/components/admin/AdminNav";
import { ActionForm, DeleteButton, MiniAction, MoneyInput, SubmitButton } from "@/components/admin/forms";
import { PhotoUploader } from "@/components/admin/PhotoUploader";
import { Img } from "@/components/site";
import { clearMaterialPhoto, createMaterial, deleteMaterial, deleteSpecialPrice, saveMaterial, saveSpecialPrice } from "@/lib/actions/admin";
import { requireAdmin } from "@/lib/auth";
import { sql } from "@/lib/db";
import { rp } from "@/lib/format";
import { mediaUrl } from "@/lib/media";

export const metadata: Metadata = { title: "Material & Harga" };

export default async function MaterialPage() {
  await requireAdmin();
  const db = sql();
  const [mats, prices, items, history] = await Promise.all([
    db<{ id: string; name: string; description: string | null; fit_for: string | null; image_path: string | null; sample_image_path: string | null;
      is_active: boolean; sort_order: number }[]>`
      select id, name, description, fit_for, image_path, sample_image_path, is_active, sort_order from materials order by sort_order, name`,
    db<{ material_id: string; item_category_id: string | null; price_per_unit: number; no_lining_discount: number; effective_from: string }[]>`
      select material_id, item_category_id, price_per_unit, no_lining_discount, effective_from from current_material_prices`,
    db<{ id: string; name: string; has_inner_lining: boolean }[]>`select id, name, has_inner_lining from item_categories order by sort_order, name`,
    db<{ material_id: string; n: number }[]>`select material_id, count(*)::int as n from material_prices group by material_id`,
  ]);
  const itemName = (id: string) => items.find((i) => i.id === id)?.name ?? "?";

  return (
    <>
      <PageHead crumb="KATALOG & FOTO" title="Material & Harga" sub="Harga per meter (lari / m²) sudah termasuk desain, hardware, kirim & pasang. Kosongkan harga = website menampilkan “Harga menyusul”. Setiap perubahan disimpan sebagai harga baru bertanggal hari ini; estimasi yang sudah terkirim tidak berubah.">
        <form action={createMaterial}><button className="rounded-full bg-adm-ink px-4 py-2.5 text-sm font-bold text-adm-bg">+ Tambah material</button></form>
      </PageHead>

      {mats.map((m) => {
        const general = prices.find((p) => p.material_id === m.id && p.item_category_id === null) ?? null;
        const specials = prices.filter((p) => p.material_id === m.id && p.item_category_id !== null);
        const usedItems = specials.map((s) => s.item_category_id!);
        const preview = general
          ? `${rp(general.price_per_unit)} / m` + (general.no_lining_discount > 0 ? ` · tanpa lapisan dalam ${rp(general.price_per_unit - general.no_lining_discount)} / m` : "")
          : "Harga menyusul";
        return (
          <div key={m.id} className={`a-card flex flex-wrap items-start gap-[18px] p-[18px] ${m.is_active ? "" : "border-dashed"}`}>
            <div className="flex flex-none gap-3">
              {([["material", "Foto tampilan (1:1)", m.image_path, "image"], ["material_sample", "Foto sampel", m.sample_image_path, "sample"]] as const).map(([kind, label, path, which]) => (
                <div key={kind} className="flex w-[130px] flex-col gap-1.5">
                  <Img src={mediaUrl(path)} className="size-[130px] rounded-xl" label="Belum ada" />
                  <span className="text-xs font-semibold text-muted-2">{label}</span>
                  <PhotoUploader kind={kind} ownerId={m.id} className="block rounded-lg bg-adm-bg p-1.5 text-center text-xs font-bold text-wood-deep">{path ? "Ganti" : "Upload"}</PhotoUploader>
                  {path && <MiniAction action={clearMaterialPhoto} fields={{ id: m.id, which }} className="text-xs font-semibold text-danger">Hapus foto</MiniAction>}
                </div>
              ))}
            </div>

            <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-3">
              <ActionForm action={saveMaterial} className="flex flex-col gap-3">
                <input type="hidden" name="id" value={m.id} />
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <input name="name" defaultValue={m.name} required aria-label="Nama material" className="field-sm max-w-xs text-lg font-extrabold" />
                  <div className="flex items-center gap-3">
                    <label className="flex items-center gap-1 text-xs text-muted-2">Urutan <input name="sort_order" type="number" defaultValue={m.sort_order} className="field-sm w-16 px-2 py-1" /></label>
                    <label className="inline-flex cursor-pointer items-center gap-2 text-[13px] font-semibold">
                      <input type="checkbox" name="is_active" defaultChecked={m.is_active} className="size-[18px] accent-wood-dark" /> Aktif
                    </label>
                  </div>
                </div>
                <div className="grid grid-cols-[repeat(auto-fit,minmax(min(180px,100%),1fr))] gap-3">
                  <label className="lbl text-[13px]">Harga per meter
                    <MoneyInput name="price" defaultValue={general?.price_per_unit} placeholder="kosong = menyusul" className="field-sm py-2.5" />
                  </label>
                  <label className="lbl text-[13px]">Potongan tanpa lapisan dalam (per m)
                    <MoneyInput name="disc" defaultValue={general?.no_lining_discount ?? 0} className="field-sm py-2.5" />
                  </label>
                </div>
                <label className="lbl text-[13px]">Deskripsi singkat
                  <input name="description" defaultValue={m.description ?? ""} className="field-sm py-2.5" />
                </label>
                <label className="lbl text-[13px]">Cocok untuk
                  <input name="fit_for" defaultValue={m.fit_for ?? ""} className="field-sm py-2.5" />
                </label>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="text-[13px] text-muted-2">Tampil di website: <strong className="text-adm-ink">{preview}</strong>{general && <> · berlaku sejak {general.effective_from}</>}</span>
                  <SubmitButton>Simpan harga</SubmitButton>
                </div>
              </ActionForm>

              <div className="flex flex-col gap-2 border-t border-[#EFEAE2] pt-3">
                <div className="flex flex-col gap-0.5">
                  <span className="text-[13px] font-bold">Harga khusus per item</span>
                  <span className="text-xs text-muted-2">Mengganti harga umum untuk item tertentu. Dipakai apa adanya, tidak dipotong lagi walau item tanpa lapisan dalam.</span>
                </div>
                {specials.map((sp) => (
                  <div key={sp.item_category_id} className="flex flex-wrap items-start gap-2">
                    <ActionForm action={saveSpecialPrice} className="flex flex-[1_1_320px] flex-wrap items-center gap-2">
                      <input type="hidden" name="material_id" value={m.id} />
                      <input type="hidden" name="old_item_id" value={sp.item_category_id!} />
                      <select name="item_id" defaultValue={sp.item_category_id!} aria-label="Item" className="field-sm flex-[1_1_180px] text-[13px]">
                        {items.filter((i) => i.id === sp.item_category_id || !usedItems.includes(i.id)).map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
                      </select>
                      <div className="flex-[1_1_140px]"><MoneyInput name="price" defaultValue={sp.price_per_unit} ariaLabel={`Harga khusus ${itemName(sp.item_category_id!)}`} className="field-sm text-[13px]" /></div>
                      <SubmitButton className="a-chip" pendingText="…">Simpan</SubmitButton>
                    </ActionForm>
                    <DeleteButton action={deleteSpecialPrice} fields={{ material_id: m.id, item_id: sp.item_category_id! }} className="a-chip-danger" title={`Hapus harga khusus ${itemName(sp.item_category_id!)}?`} description="Item ini kembali memakai harga umum material." />
                  </div>
                ))}
                {items.some((i) => !usedItems.includes(i.id)) && (
                  <ActionForm action={saveSpecialPrice} resetOnOk className="flex flex-wrap items-center gap-2">
                    <input type="hidden" name="material_id" value={m.id} />
                    <select name="item_id" defaultValue="" required aria-label="Item baru" className="field-sm flex-[1_1_180px] text-[13px]">
                      <option value="" disabled>+ Pilih item untuk harga khusus</option>
                      {items.filter((i) => !usedItems.includes(i.id)).map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
                    </select>
                    <div className="flex-[1_1_140px]"><MoneyInput name="price" placeholder="Rp per meter" ariaLabel="Harga khusus" className="field-sm text-[13px]" /></div>
                    <SubmitButton className="rounded-full border-[1.5px] border-dashed border-[#C9BBA6] px-3.5 py-1.5 text-[13px] font-bold text-wood-deep" pendingText="…">Tambah</SubmitButton>
                  </ActionForm>
                )}
              </div>
              <div className="flex items-center justify-between gap-3 text-xs text-muted-2">
                <span>Riwayat harga tersimpan: {history.find((h) => h.material_id === m.id)?.n ?? 0} baris</span>
                <DeleteButton action={deleteMaterial} fields={{ id: m.id }} label="Hapus material" className="text-xs font-bold text-danger" title={`Hapus material "${m.name}"?`} description="Material dan seluruh riwayat harganya dihapus. Lead lama tetap menyimpan nama material. Lebih aman: nonaktifkan saja." />
              </div>
            </div>
          </div>
        );
      })}
    </>
  );
}

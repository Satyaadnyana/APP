import type { Metadata } from "next";
import { PageHead } from "@/components/admin/AdminNav";
import { ActionForm, MiniAction, SubmitButton } from "@/components/admin/forms";
import { PhotoUploader } from "@/components/admin/PhotoUploader";
import { Img } from "@/components/site";
import { resetSlot, saveSettings, saveSlotAlt } from "@/lib/actions/admin";
import { requireAdmin } from "@/lib/auth";
import { sql } from "@/lib/db";
import { mediaUrl } from "@/lib/media";
import { getSettings } from "@/lib/queries";

export const metadata: Metadata = { title: "Tampilan Situs" };
const RATIO: Record<string, string> = { "3:4": "aspect-[3/4]", "4:3": "aspect-[4/3]", "16:9": "aspect-video", "1:1": "aspect-square" };
const PAGES = ["Tampilan Awal", "Beranda", "Konsultasi"];

export default async function SitusPage() {
  await requireAdmin();
  const [slots, settings] = await Promise.all([
    sql()<{ slot: string; label: string; page: string; aspect_ratio: string; storage_path: string | null; alt: string | null }[]>`
      select slot, label, page, aspect_ratio, storage_path, alt from site_media order by slot`,
    getSettings(),
  ]);
  const pages = [...PAGES, ...new Set(slots.map((s) => s.page).filter((p) => !PAGES.includes(p)))];

  return (
    <>
      <PageHead crumb="KATALOG & FOTO" title="Tampilan Situs" sub="Foto tetap di halaman publik dan data kontak di footer. Slot kosong memakai latar polos." />

      <section className="a-card flex flex-col gap-4 p-5 sm:p-[22px]">
        <h2 className="text-lg font-extrabold">Kontak & pengaturan</h2>
        <ActionForm action={saveSettings}>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(240px,100%),1fr))] gap-3">
            <label className="lbl text-[13px]">Nomor WhatsApp admin
              <input name="whatsapp_admin" defaultValue={settings.whatsapp} inputMode="tel" placeholder="628xxxxxxxxxx" className="field-sm py-2.5" />
              <span className="text-xs font-medium text-muted-2">Tujuan semua tombol WhatsApp di website.</span>
            </label>
            <label className="lbl text-[13px]">Instagram
              <input name="instagram" defaultValue={settings.instagram} placeholder="rakitruang.studio" className="field-sm py-2.5" />
            </label>
            <label className="lbl text-[13px]">Alamat workshop
              <input name="workshop_address" defaultValue={settings.workshopAddress} className="field-sm py-2.5" />
            </label>
          </div>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(240px,100%),1fr))] gap-3">
            <label className="lbl text-[13px]">Jam operasional
              <textarea name="opening_hours" rows={2} defaultValue={settings.openingHours} placeholder={"Senin–Sabtu 08.00–17.00"} className="field-sm py-2.5" />
            </label>
            <label className="lbl text-[13px]">Catatan estimasi
              <textarea name="estimate_disclaimer" rows={2} defaultValue={settings.disclaimer} className="field-sm py-2.5" />
            </label>
          </div>
          <div className="flex justify-end"><SubmitButton>Simpan pengaturan</SubmitButton></div>
        </ActionForm>
      </section>

      {pages.map((page) => (
        <section key={page} className="flex flex-col gap-3">
          <h2 className="text-lg font-extrabold">Halaman {page}</h2>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(min(220px,100%),1fr))] items-start gap-3.5">
            {slots.filter((s) => s.page === page).map((s) => (
              <div key={s.slot} className="flex flex-col overflow-hidden rounded-[14px] border border-adm-line bg-white">
                <Img src={mediaUrl(s.storage_path)} alt={s.alt ?? ""} className={`w-full ${RATIO[s.aspect_ratio] ?? "aspect-[4/3]"} max-h-[300px]`} label="Belum ada foto" />
                <div className="flex flex-col gap-2 p-3">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-sm font-bold">{s.label}</span>
                    <span className="text-xs text-muted-2">{s.aspect_ratio}</span>
                  </div>
                  <ActionForm action={saveSlotAlt} className="flex gap-1.5">
                    <input type="hidden" name="slot" value={s.slot} />
                    <input name="alt" defaultValue={s.alt ?? ""} placeholder="Deskripsi foto (alt)" aria-label={`Deskripsi ${s.label}`} className="field-sm min-w-0 flex-1 text-[13px]" />
                    <SubmitButton className="a-chip" pendingText="…">OK</SubmitButton>
                  </ActionForm>
                  <div className="flex gap-1.5">
                    <div className="flex-1">
                      <PhotoUploader kind="site" ownerId={s.slot} className="block rounded-lg bg-adm-bg p-2 text-center text-[13px] font-bold text-wood-deep">Ganti foto</PhotoUploader>
                    </div>
                    {s.storage_path && <MiniAction action={resetSlot} fields={{ slot: s.slot }} className="rounded-lg border-[1.5px] border-adm-field px-2.5 py-2 text-xs font-bold">Kosongkan</MiniAction>}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      ))}
    </>
  );
}

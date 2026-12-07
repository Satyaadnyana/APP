import type { Metadata } from "next";
import { PageHead } from "@/components/admin/AdminNav";
import { ActionForm, DeleteButton, MoneyInput, SubmitButton } from "@/components/admin/forms";
import { Tabs } from "@/components/admin/ui";
import { createZone, deleteZone, saveDistricts, saveZone } from "@/lib/actions/admin";
import { requireAdmin } from "@/lib/auth";
import { sql } from "@/lib/db";

export const metadata: Metadata = { title: "Zona & Wilayah" };
const RATES = [
  ["service_visit", "Ongkos datang (service)"],
  ["service_minimum", "Biaya minimum service"],
  ["survey", "Biaya survey (design & build)"],
] as const;

export default async function ZonaPage({ searchParams }: PageProps<"/admin/zona">) {
  await requireAdmin();
  const sp = await searchParams;
  const db = sql();
  const [zones, rates, regs, counts] = await Promise.all([
    db<{ id: string; name: string; description: string | null; requires_confirmation: boolean; is_active: boolean }[]>`
      select id, name, description, requires_confirmation, is_active from zones order by sort_order, name`,
    db<{ zone_id: string; rate_type: string; amount: number }[]>`select zone_id, rate_type::text, amount from current_zone_rates`,
    db<{ code: string; name: string; type: string; is_served: boolean; total: number; unassigned: number }[]>`
      select r.code, r.name, r.type, r.is_served,
             (select count(*) from districts d where d.regency_code = r.code)::int as total,
             (select count(*) from districts d where d.regency_code = r.code and d.is_served and d.zone_id is null)::int as unassigned
      from regencies r order by r.type desc, r.name`,
    db<{ zone_id: string; n: number }[]>`select zone_id, count(*)::int as n from districts where zone_id is not null group by zone_id`,
  ]);
  const reg = regs.find((r) => r.code === sp.reg) ?? regs[0];
  const districts = reg
    ? await db<{ code: string; name: string; zone_id: string | null; is_served: boolean; zips: string | null }[]>`
        select d.code, d.name, d.zone_id, d.is_served,
               (select string_agg(postal_code, ', ' order by postal_code) from district_postal_codes p where p.district_code = d.code) as zips
        from districts d where d.regency_code = ${reg.code} order by d.name`
    : [];
  const regLabel = (r: { type: string; name: string }) => (r.type === "kota" ? "Kota " : "Kab. ") + r.name;

  return (
    <>
      <PageHead crumb="OPERASIONAL" title="Zona & Wilayah" sub="Zona = kelompok kecamatan dengan ongkos yang sama. Saat ini website TIDAK menampilkan ongkos; tarif dipakai sebagai acuan admin dan tercatat di tiket service. Kecamatan tanpa zona / zona “wajib konfirmasi” selalu dikonfirmasi admin." />

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-extrabold">Zona & tarif</h2>
        <div className="grid grid-cols-[repeat(auto-fill,minmax(min(320px,100%),1fr))] items-start gap-3.5">
          {zones.map((z) => (
            <div key={z.id} className={`a-card flex flex-col gap-3 p-4 ${z.is_active ? "" : "border-dashed opacity-80"}`}>
              <ActionForm action={saveZone} className="flex flex-col gap-2.5">
                <input type="hidden" name="id" value={z.id} />
                <div className="flex items-center justify-between gap-2">
                  <input name="name" defaultValue={z.name} required aria-label="Nama zona" className="field-sm font-bold" />
                  <span className="whitespace-nowrap text-xs text-muted-2">{counts.find((c) => c.zone_id === z.id)?.n ?? 0} kec.</span>
                </div>
                <input name="description" defaultValue={z.description ?? ""} placeholder="Keterangan, mis. 0–10 km dari workshop" className="field-sm text-[13px]" />
                {RATES.map(([k, l]) => (
                  <label key={k} className="flex flex-col gap-1 text-xs font-semibold text-body">{l}
                    <MoneyInput name={k} defaultValue={rates.find((r) => r.zone_id === z.id && r.rate_type === k)?.amount ?? null} placeholder="kosong = belum ditentukan" className="field-sm text-[13px]" />
                  </label>
                ))}
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold"><input type="checkbox" name="requires_confirmation" defaultChecked={z.requires_confirmation} className="size-[18px] accent-wood-dark" /> Wajib konfirmasi admin (lokasi jauh / akses sulit)</label>
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold"><input type="checkbox" name="is_active" defaultChecked={z.is_active} className="size-[18px] accent-wood-dark" /> Aktif</label>
                <SubmitButton className="a-chip bg-adm-ink py-2.5 text-adm-bg hover:bg-black">Simpan zona</SubmitButton>
              </ActionForm>
              <DeleteButton action={deleteZone} fields={{ id: z.id }} className="self-start text-xs font-bold text-danger" title={`Hapus ${z.name}?`} description="Kecamatan di zona ini kembali “belum diatur” (ongkos dikonfirmasi admin)." />
            </div>
          ))}
          <div className="a-card flex flex-col gap-2.5 border-dashed p-4">
            <span className="text-sm font-extrabold">Tambah zona</span>
            <ActionForm action={createZone} resetOnOk className="flex flex-col gap-2.5">
              <input name="name" required placeholder="mis. Zona 5 (sangat jauh)" className="field-sm" />
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold"><input type="checkbox" name="requires_confirmation" className="size-[18px] accent-wood-dark" /> Wajib konfirmasi admin</label>
              <SubmitButton className="a-chip">+ Tambah</SubmitButton>
            </ActionForm>
          </div>
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-extrabold">Pembagian kecamatan</h2>
        <Tabs items={regs.map((r) => ({ href: `/admin/zona?reg=${r.code}`, label: `${regLabel(r)}${r.unassigned ? ` · ${r.unassigned} belum` : ""}`, on: r.code === reg?.code }))} />
        {reg && (
          <ActionForm action={saveDistricts} key={reg.code} className="a-card flex flex-col gap-3 p-4 sm:p-5">
            <input type="hidden" name="regency" value={reg.code} />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-base font-extrabold">{regLabel(reg)} <span className="text-sm font-medium text-muted-2">· {reg.total} kecamatan</span></span>
              <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-semibold"><input type="checkbox" name="regency_served" defaultChecked={reg.is_served} className="size-5 accent-wood-dark" /> Kab/kota ini dilayani</label>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-sm">
                <thead className="text-left text-xs text-muted-2"><tr><th className="py-2 pr-3">Kecamatan</th><th className="py-2 pr-3">Zona</th><th className="py-2 pr-3">Dilayani</th><th className="py-2">Kode pos</th></tr></thead>
                <tbody>
                  {districts.map((d) => (
                    <tr key={d.code} className="border-t border-[#EFEAE2]">
                      <td className="py-2 pr-3 font-semibold">{d.name}</td>
                      <td className="py-2 pr-3">
                        <select name={`zone_${d.code}`} defaultValue={d.zone_id ?? ""} aria-label={`Zona ${d.name}`} className={`field-sm py-1.5 text-[13px] ${!d.zone_id && d.is_served ? "border-[#E0B97A] bg-[#FFF9EE]" : ""}`}>
                          <option value="">— belum diatur (konfirmasi admin) —</option>
                          {zones.map((z) => <option key={z.id} value={z.id}>{z.name}</option>)}
                        </select>
                      </td>
                      <td className="py-2 pr-3"><input type="checkbox" name={`served_${d.code}`} defaultChecked={d.is_served} aria-label={`${d.name} dilayani`} className="size-[18px] accent-wood-dark" /></td>
                      <td className="py-2 text-xs text-muted-2">{d.zips ?? "-"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex justify-end"><SubmitButton>Simpan pembagian</SubmitButton></div>
          </ActionForm>
        )}
      </section>
    </>
  );
}

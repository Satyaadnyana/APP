import type { Metadata } from "next";
import Link from "next/link";
import { PageHead } from "@/components/admin/AdminNav";
import { ActionForm, DeleteButton, SubmitButton } from "@/components/admin/forms";
import { Empty, LEAD_LABEL, Pill, Tabs } from "@/components/admin/ui";
import { WaIcon } from "@/components/site";
import { deleteLead, saveCustomerNote, saveLead } from "@/lib/actions/admin";
import { requireAdmin } from "@/lib/auth";
import { sql } from "@/lib/db";
import { isUuid } from "@/lib/form";
import { fmtDate, num, rp, unitSuffix, waLink, type PricingMethod } from "@/lib/format";

export const metadata: Metadata = { title: "Lead Konsultasi" };
const STATUSES = Object.keys(LEAD_LABEL);

export default async function LeadPage({ searchParams }: PageProps<"/admin/lead">) {
  await requireAdmin();
  const sp = await searchParams;
  const status = typeof sp.status === "string" && STATUSES.includes(sp.status) ? sp.status : null;
  const db = sql();
  const [counts, leads] = await Promise.all([
    db<{ status: string; n: number }[]>`select status::text, count(*)::int as n from consultations group by status`,
    db<{ id: string; code: string; status: string; mode: string | null; room: string | null; items: string | null; total: number | null;
      name: string | null; material: string | null; created_at: Date }[]>`
      select c.id, c.code, c.status::text, c.mode::text, r.name as room,
             (select string_agg(item_name, ', ') from consultation_items ci where ci.consultation_id = c.id) as items,
             c.estimated_total as total, cu.name, m.name as material, c.created_at
      from consultations c left join rooms r on r.id = c.room_id left join customers cu on cu.id = c.customer_id
      left join materials m on m.id = c.material_id
      where ${status}::text is null or c.status::text = ${status}
      order by c.created_at desc limit 200`,
  ]);
  const selId = typeof sp.id === "string" && isUuid(sp.id) ? sp.id : leads[0]?.id;
  const [lead] = selId
    ? await db<{ id: string; code: string; status: string; mode: string | null; notes: string | null; admin_notes: string | null; total: number | null;
        created_at: Date; room: string | null; customer_id: string | null; name: string | null; phone: string | null; customer_notes: string | null }[]>`
        select c.id, c.code, c.status::text, c.mode::text, c.notes, c.admin_notes, c.estimated_total as total, c.created_at, r.name as room,
               cu.id as customer_id, cu.name, cu.phone, cu.notes as customer_notes
        from consultations c left join rooms r on r.id = c.room_id left join customers cu on cu.id = c.customer_id
        where c.id = ${selId}`
    : [];
  const items = lead
    ? await db<{ id: string; item_name: string; model_name: string | null; material_name: string | null; pricing_method: PricingMethod;
        length_cm: number | null; width_cm: number | null; height_cm: number | null; billable_qty: number; unit_price: number; subtotal: number }[]>`
        select id, item_name, model_name, material_name, pricing_method, length_cm, width_cm, height_cm, billable_qty, unit_price, subtotal
        from consultation_items where consultation_id = ${lead.id} order by id`
    : [];
  const total = counts.reduce((a, c) => a + c.n, 0);
  const tab = (s: string | null) => "/admin/lead" + (s ? `?status=${s}` : "");

  return (
    <>
      <PageHead crumb="OPERASIONAL" title="Lead Konsultasi" sub="Setiap kali pengunjung menekan tombol WhatsApp di Konsultasi, pilihannya tersimpan di sini dengan kode RR-…. Harga disalin saat itu dan tidak berubah walau harga material diganti." />
      <Tabs items={[{ href: tab(null), label: `Semua (${total})`, on: !status }, ...STATUSES.map((s) => ({ href: tab(s), label: `${LEAD_LABEL[s]} (${counts.find((c) => c.status === s)?.n ?? 0})`, on: status === s }))]} />

      <div className="flex flex-wrap items-start gap-5">
        <div className="a-card flex max-h-[75vh] flex-[1_1_300px] flex-col overflow-y-auto p-2.5">
          {leads.map((l) => (
            <Link key={l.id} href={`/admin/lead?${new URLSearchParams({ ...(status ? { status } : {}), id: l.id })}`}
              className={`flex flex-col gap-1 rounded-xl px-3 py-2.5 text-sm ${l.id === selId ? "bg-[#FBF6EF] ring-2 ring-wood-dark" : "hover:bg-[#FBF6EF]"}`}>
              <div className="flex flex-wrap justify-between gap-2"><span className="font-extrabold">{l.code}</span><Pill status={l.status} label={LEAD_LABEL[l.status]} /></div>
              <span className="truncate text-[13px] text-body">{l.name ?? "Tanpa nama"} · {l.room ?? l.items ?? "-"}</span>
              <span className="text-xs text-muted-2">{l.material ?? "-"} · {l.total !== null ? rp(l.total) : "Menyusul"} · {fmtDate(l.created_at)}</span>
            </Link>
          ))}
          {!leads.length && <span className="p-6 text-center text-sm text-muted-2">Belum ada lead.</span>}
        </div>

        {lead ? (
          <div className="a-card flex min-w-0 flex-[999_1_460px] flex-col gap-4 p-5 sm:p-[22px]">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex flex-col gap-1">
                <span className="text-[22px] font-extrabold">{lead.code}</span>
                <span className="text-sm text-body">{lead.mode === "per_ruangan" ? `Per Ruangan · ${lead.room ?? "-"}` : lead.mode === "per_item" ? "Per Item" : "Custom"} · {fmtDate(lead.created_at)}</span>
                <span className="text-sm text-body">{lead.name ?? "Tanpa nama"}{lead.phone ? ` · +${lead.phone}` : " · nomor belum ada (lihat chat WhatsApp)"}</span>
              </div>
              {lead.phone && (
                <a href={waLink(lead.phone, `Halo ${lead.name ?? ""}, kami dari Rakit Ruang terkait konsultasi ${lead.code}.`)} target="_blank" rel="noopener noreferrer" className="btn-wa px-[18px] py-2.5 text-sm"><WaIcon size={16} /> Chat customer</a>
              )}
            </div>
            <div className="overflow-x-auto rounded-xl border border-[#EFEAE2]">
              <table className="w-full min-w-[560px] text-sm">
                <thead className="bg-[#F8F5F0] text-left text-xs text-muted-2">
                  <tr><th className="px-3 py-2">Item</th><th className="px-3 py-2">Ukuran (P×L×T cm)</th><th className="px-3 py-2 text-right">Qty</th><th className="px-3 py-2 text-right">Harga</th><th className="px-3 py-2 text-right">Subtotal</th></tr>
                </thead>
                <tbody>
                  {items.map((it) => (
                    <tr key={it.id} className="border-t border-[#EFEAE2]">
                      <td className="px-3 py-2"><div className="font-bold">{it.item_name}</div><div className="text-xs text-muted-2">{[it.model_name, it.material_name].filter(Boolean).join(" · ")}</div></td>
                      <td className="px-3 py-2">{it.length_cm ?? "-"}×{it.width_cm ?? "-"}×{it.height_cm ?? "-"}</td>
                      <td className="px-3 py-2 text-right">{num(it.billable_qty)} {unitSuffix[it.pricing_method]}</td>
                      <td className="px-3 py-2 text-right">{it.unit_price > 0 ? rp(it.unit_price) : "Menyusul"}</td>
                      <td className="px-3 py-2 text-right font-bold">{it.unit_price > 0 ? rp(it.subtotal) : "—"}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot><tr className="border-t border-adm-line bg-[#F8F5F0]"><td colSpan={4} className="px-3 py-2 font-bold">Estimasi total</td><td className="px-3 py-2 text-right font-extrabold">{lead.total !== null ? rp(lead.total) : "Menyusul"}</td></tr></tfoot>
              </table>
            </div>
            {lead.notes && <div className="rounded-xl bg-[#F8F5F0] p-3.5 text-sm"><strong>Catatan customer:</strong> {lead.notes}</div>}
            <ActionForm action={saveLead} key={lead.id} className="flex flex-col gap-3 border-t border-[#EFEAE2] pt-4">
              <input type="hidden" name="id" value={lead.id} />
              <div className="grid grid-cols-[repeat(auto-fit,minmax(min(200px,100%),1fr))] gap-3">
                <label className="lbl text-[13px]">Status
                  <select name="status" defaultValue={lead.status} className="field-sm py-2.5">
                    {STATUSES.map((s) => <option key={s} value={s}>{LEAD_LABEL[s]}</option>)}
                  </select>
                </label>
              </div>
              <label className="lbl text-[13px]">Catatan admin
                <textarea name="admin_notes" rows={3} defaultValue={lead.admin_notes ?? ""} placeholder="hasil survey, penawaran, jadwal…" className="field-sm py-2.5" />
              </label>
              <div className="flex justify-end"><SubmitButton>Simpan</SubmitButton></div>
            </ActionForm>
            {lead.customer_id && (
              <ActionForm action={saveCustomerNote} key={"c" + lead.customer_id} className="flex flex-col gap-2">
                <input type="hidden" name="customer_id" value={lead.customer_id} />
                <label className="lbl text-[13px]">Catatan tentang customer (dipakai juga di Service)
                  <input name="notes" defaultValue={lead.customer_notes ?? ""} className="field-sm py-2.5" />
                </label>
                <SubmitButton className="a-chip self-end" pendingText="…">Simpan catatan customer</SubmitButton>
              </ActionForm>
            )}
            <div className="border-t border-[#EFEAE2] pt-3">
              <DeleteButton action={deleteLead} fields={{ id: lead.id }} label="Hapus lead" title={`Hapus lead ${lead.code}?`} description="Lead dan rinciannya dihapus. Data customer tetap ada." />
            </div>
          </div>
        ) : (
          <div className="flex-[999_1_460px]"><Empty>Pilih lead di daftar.</Empty></div>
        )}
      </div>
    </>
  );
}

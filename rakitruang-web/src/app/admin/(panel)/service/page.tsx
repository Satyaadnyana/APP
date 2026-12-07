import type { Metadata } from "next";
import Link from "next/link";
import { PageHead } from "@/components/admin/AdminNav";
import { ActionForm, DeleteButton, MoneyInput, SubmitButton } from "@/components/admin/forms";
import { Empty, LEVEL_LABEL, Pill, SVC_LABEL, Tabs } from "@/components/admin/ui";
import { WaIcon } from "@/components/site";
import { deleteService, saveCustomerNote, saveService } from "@/lib/actions/admin";
import { requireAdmin } from "@/lib/auth";
import { sql } from "@/lib/db";
import { isUuid } from "@/lib/form";
import { fmtDate, rp, waLink } from "@/lib/format";
import { signedUrls } from "@/lib/storage";

export const metadata: Metadata = { title: "Service" };
const STATUSES = ["baru", "dinilai", "dijadwalkan", "dikerjakan", "selesai", "batal"];

/** timestamptz → nilai input datetime-local (WIB) */
const toLocal = (d: Date | null) =>
  d ? new Date(d.getTime() + 7 * 3600_000).toISOString().slice(0, 16) : "";

export default async function ServiceAdminPage({ searchParams }: PageProps<"/admin/service">) {
  await requireAdmin();
  const sp = await searchParams;
  const status = typeof sp.status === "string" && [...STATUSES, "draft"].includes(sp.status) ? sp.status : null;
  const db = sql();
  const [counts, rows] = await Promise.all([
    db<{ status: string; n: number }[]>`select status::text, count(*)::int as n from service_requests group by status`,
    db<{ id: string; code: string; status: string; name: string; item: string | null; kec: string; photos: number; created_at: Date }[]>`
      select s.id, s.code, s.status::text, cu.name, coalesce(i.name, s.item_description, 'Lainnya') as item, d.name as kec,
             (select count(*) from service_request_photos p where p.service_request_id = s.id)::int as photos, s.created_at
      from service_requests s join customers cu on cu.id = s.customer_id
      join customer_addresses a on a.id = s.address_id join districts d on d.code = a.district_code
      left join item_categories i on i.id = s.item_category_id
      where (${status}::text is null and s.status <> 'draft') or s.status::text = ${status}
      order by s.created_at desc limit 200`,
  ]);
  const selId = typeof sp.id === "string" && isUuid(sp.id) ? sp.id : rows[0]?.id;
  const [svc] = selId
    ? await db<{ id: string; code: string; status: string; customer_id: string; name: string; phone: string; customer_notes: string | null;
        address_line: string; postal_code: string; kec: string; regency: string; reg_type: string; zone: string | null;
        item: string | null; item_description: string | null; problem_description: string; damage_level_customer: string; damage_level_admin: string;
        visit_fee_quoted: number | null; fee_needs_confirmation: boolean; visit_fee_final: number | null; minimum_charge: number | null;
        repair_cost_min: number | null; repair_cost_max: number | null; scheduled_at: Date | null; admin_notes: string | null;
        submitted_at: Date | null; created_at: Date }[]>`
        select s.id, s.code, s.status::text, cu.id as customer_id, cu.name, cu.phone, cu.notes as customer_notes,
               a.address_line, a.postal_code, d.name as kec, r.name as regency, r.type as reg_type, z.name as zone,
               i.name as item, s.item_description, s.problem_description, s.damage_level_customer::text, s.damage_level_admin::text,
               s.visit_fee_quoted, s.fee_needs_confirmation, s.visit_fee_final, s.minimum_charge, s.repair_cost_min, s.repair_cost_max,
               s.scheduled_at, s.admin_notes, s.submitted_at, s.created_at
        from service_requests s join customers cu on cu.id = s.customer_id
        join customer_addresses a on a.id = s.address_id join districts d on d.code = a.district_code
        join regencies r on r.code = d.regency_code left join zones z on z.id = s.zone_id
        left join item_categories i on i.id = s.item_category_id
        where s.id = ${selId}`
    : [];
  const photos = svc
    ? await db<{ id: string; storage_path: string; thumb_path: string | null }[]>`
        select id, storage_path, thumb_path from service_request_photos where service_request_id = ${svc.id} order by sort_order`
    : [];
  const urls = await signedUrls("service", photos.flatMap((p) => [p.storage_path, p.thumb_path ?? p.storage_path]));
  const total = counts.filter((c) => c.status !== "draft").reduce((a, c) => a + c.n, 0);
  const tab = (s: string | null) => "/admin/service" + (s ? `?status=${s}` : "");
  const feeText = svc ? (svc.visit_fee_quoted !== null ? rp(svc.visit_fee_quoted) : "dikonfirmasi admin (belum ada tarif otomatis)") : "";
  const furn = svc ? svc.item ?? svc.item_description ?? "Lainnya" : "";

  return (
    <>
      <PageHead crumb="OPERASIONAL" title="Service" sub="Permintaan service dari website (tiket SV-…). Foto disimpan di bucket private: hanya admin yang bisa membuka, lewat tautan sementara 1 jam." />
      <Tabs items={[{ href: tab(null), label: `Semua (${total})`, on: !status }, ...STATUSES.map((s) => ({ href: tab(s), label: `${SVC_LABEL[s]} (${counts.find((c) => c.status === s)?.n ?? 0})`, on: status === s }))]} />

      <div className="flex flex-wrap items-start gap-5">
        <div className="a-card flex max-h-[75vh] flex-[1_1_300px] flex-col overflow-y-auto p-2.5">
          {rows.map((r) => (
            <Link key={r.id} href={`/admin/service?${new URLSearchParams({ ...(status ? { status } : {}), id: r.id })}`}
              className={`flex flex-col gap-1 rounded-xl px-3 py-2.5 ${r.id === selId ? "bg-[#FBF6EF] ring-2 ring-wood-dark" : "hover:bg-[#FBF6EF]"}`}>
              <div className="flex flex-wrap justify-between gap-2"><span className="font-extrabold">{r.code}</span><Pill status={r.status} /></div>
              <span className="text-[13px] text-body">{r.name} · {r.item}</span>
              <span className="text-xs text-muted-2">Kec. {r.kec} · {r.photos} foto · {fmtDate(r.created_at)}</span>
            </Link>
          ))}
          {!rows.length && <span className="p-6 text-center text-sm text-muted-2">Belum ada permintaan.</span>}
        </div>

        {svc ? (
          <div className="a-card flex min-w-0 flex-[999_1_460px] flex-col gap-4 p-5 sm:p-[22px]">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex flex-col gap-1">
                <span className="text-[22px] font-extrabold">{svc.code}</span>
                <span className="text-sm text-body">{svc.name} · +{svc.phone}</span>
                <span className="text-sm text-body">{svc.address_line}, Kec. {svc.kec}, {svc.reg_type === "kota" ? "Kota" : "Kab."} {svc.regency} {svc.postal_code}</span>
                <span className="text-xs text-muted-2">Masuk {fmtDate(svc.submitted_at ?? svc.created_at)} · Zona: {svc.zone ?? "belum diatur"}</span>
              </div>
              <a href={waLink(svc.phone, `Halo ${svc.name}, kami dari Rakit Ruang terkait permintaan service ${svc.code}.`)} target="_blank" rel="noopener noreferrer" className="btn-wa px-[18px] py-2.5 text-sm"><WaIcon size={16} /> Chat customer</a>
            </div>
            <div className="flex flex-col gap-1.5 rounded-xl bg-[#F8F5F0] p-3.5 text-sm">
              <span><strong>{furn}</strong>{svc.item && svc.item_description ? ` (${svc.item_description})` : ""} · perkiraan customer: {LEVEL_LABEL[svc.damage_level_customer]}</span>
              <span className="whitespace-pre-line text-body">{svc.problem_description}</span>
            </div>
            <div className="flex flex-col gap-2">
              <span className="text-[15px] font-extrabold">Foto dari customer ({photos.length})</span>
              <div className="grid grid-cols-[repeat(auto-fill,minmax(min(120px,45%),1fr))] gap-2.5">
                {photos.map((p, i) => {
                  const full = urls[p.storage_path];
                  const th = urls[p.thumb_path ?? p.storage_path] ?? full;
                  return full ? (
                    <a key={p.id} href={full} target="_blank" rel="noopener noreferrer" className="block overflow-hidden rounded-[10px]">
                      <img src={th} alt={`Foto kerusakan ${i + 1}`} className="block aspect-square w-full object-cover transition hover:scale-105" />
                    </a>
                  ) : (
                    <div key={p.id} className="ph flex aspect-square items-end rounded-[10px] p-1.5"><span className="rounded-full bg-adm-bg px-2 text-[11px] font-semibold">Foto {i + 1}</span></div>
                  );
                })}
              </div>
            </div>
            <ActionForm action={saveService} key={svc.id} className="flex flex-col gap-3 border-t border-[#EFEAE2] pt-4">
              <input type="hidden" name="id" value={svc.id} />
              <div className="grid grid-cols-[repeat(auto-fit,minmax(min(190px,100%),1fr))] gap-3">
                <label className="lbl text-[13px]">Kerusakan (penilaian admin)
                  <select name="damage_level_admin" defaultValue={svc.damage_level_admin} className="field-sm py-2.5">
                    <option value="belum_dinilai">Belum dinilai</option><option value="ringan">Ringan</option><option value="sedang">Sedang</option><option value="berat">Berat</option>
                  </select>
                </label>
                <label className="lbl text-[13px]">Status
                  <select name="status" defaultValue={svc.status} className="field-sm py-2.5">
                    {(svc.status === "draft" ? ["draft", ...STATUSES] : STATUSES).map((s) => <option key={s} value={s}>{SVC_LABEL[s]}</option>)}
                  </select>
                </label>
                <label className="lbl text-[13px]">Jadwal kunjungan
                  <input name="scheduled_at" type="datetime-local" defaultValue={toLocal(svc.scheduled_at)} className="field-sm py-2.5" />
                </label>
                <label className="lbl text-[13px]">Ongkos ke lokasi (final)
                  <MoneyInput name="visit_fee_final" defaultValue={svc.visit_fee_final} placeholder={svc.visit_fee_quoted !== null ? String(svc.visit_fee_quoted) : "0"} className="field-sm py-2.5" />
                </label>
                <label className="lbl text-[13px]">Biaya perbaikan min
                  <MoneyInput name="repair_cost_min" defaultValue={svc.repair_cost_min} className="field-sm py-2.5" />
                </label>
                <label className="lbl text-[13px]">Biaya perbaikan maks
                  <MoneyInput name="repair_cost_max" defaultValue={svc.repair_cost_max} className="field-sm py-2.5" />
                </label>
              </div>
              <span className="text-[13px] text-muted-2">Ongkos saat customer mengirim: {feeText}{svc.minimum_charge !== null ? ` · biaya minimum zona ${rp(svc.minimum_charge)}` : ""}</span>
              <label className="lbl text-[13px]">Catatan admin
                <textarea name="admin_notes" rows={3} defaultValue={svc.admin_notes ?? ""} className="field-sm py-2.5" />
              </label>
              <div className="flex justify-end"><SubmitButton>Simpan</SubmitButton></div>
            </ActionForm>
            <ActionForm action={saveCustomerNote} key={"c" + svc.customer_id} className="flex flex-col gap-2">
              <input type="hidden" name="customer_id" value={svc.customer_id} />
              <label className="lbl text-[13px]">Catatan tentang customer
                <input name="notes" defaultValue={svc.customer_notes ?? ""} className="field-sm py-2.5" />
              </label>
              <SubmitButton className="a-chip self-end" pendingText="…">Simpan catatan customer</SubmitButton>
            </ActionForm>
            <div className="border-t border-[#EFEAE2] pt-3">
              <DeleteButton action={deleteService} fields={{ id: svc.id }} label="Hapus permintaan" title={`Hapus ${svc.code}?`} description="Permintaan dan semua fotonya dihapus permanen. Data customer & alamat tetap ada." />
            </div>
          </div>
        ) : (
          <div className="flex-[999_1_460px]"><Empty>Pilih permintaan di daftar.</Empty></div>
        )}
      </div>
    </>
  );
}

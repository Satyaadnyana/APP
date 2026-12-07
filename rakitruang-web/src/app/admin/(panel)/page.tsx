import Link from "next/link";
import { PageHead } from "@/components/admin/AdminNav";
import { LEAD_LABEL, Pill } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/auth";
import { sql } from "@/lib/db";
import { fmtDate, rp } from "@/lib/format";

export default async function Dashboard() {
  const admin = await requireAdmin();
  const db = sql();
  const [[s], leads, svcs, usage] = await Promise.all([
    db<{ lead_week: number; svc_new: number; models_active: number; models_nophoto: number; photos: number; unassigned: number;
      no_price: number; wa_set: boolean }[]>`
      select
        (select count(*) from consultations where created_at > now() - interval '7 days')::int as lead_week,
        (select count(*) from service_requests where status = 'baru')::int as svc_new,
        (select count(*) from design_models where is_active)::int as models_active,
        (select count(*) from design_models m where not exists (select 1 from design_model_images i where i.model_id = m.id))::int as models_nophoto,
        ((select count(*) from design_model_images) + (select count(*) from project_images))::int as photos,
        (select count(*) from unassigned_districts)::int as unassigned,
        (select count(*) from materials m where m.is_active and not exists (select 1 from current_material_prices p where p.material_id = m.id))::int as no_price,
        coalesce((select value #>> '{}' from app_settings where key = 'whatsapp_admin') ~ '^62[0-9]{8,13}$', false) as wa_set`,
    db<{ id: string; code: string; status: string; mode: string | null; room: string | null; item: string | null; total: number | null;
      name: string | null; created_at: Date }[]>`
      select c.id, c.code, c.status, c.mode, r.name as room,
             (select string_agg(item_name, ', ') from consultation_items ci where ci.consultation_id = c.id) as item,
             c.estimated_total as total, cu.name, c.created_at
      from consultations c left join rooms r on r.id = c.room_id left join customers cu on cu.id = c.customer_id
      order by c.created_at desc limit 5`,
    db<{ id: string; code: string; status: string; name: string; item: string | null; kec: string; created_at: Date }[]>`
      select s.id, s.code, s.status, cu.name, coalesce(i.name, s.item_description) as item, d.name as kec, s.created_at
      from service_requests s join customers cu on cu.id = s.customer_id
      join customer_addresses a on a.id = s.address_id join districts d on d.code = a.district_code
      left join item_categories i on i.id = s.item_category_id
      where s.status <> 'draft' order by s.created_at desc limit 5`,
    db<{ item: string; size: string }[]>`select * from db_usage() limit 1`.catch(() => []),
  ]);

  const stats = [
    { k: "Lead konsultasi 7 hari", v: s.lead_week, hint: "Lihat lead →", href: "/admin/lead" },
    { k: "Service baru", v: s.svc_new, hint: "Perlu dinilai →", href: "/admin/service?status=baru" },
    { k: "Model aktif", v: s.models_active, hint: `Model tanpa foto: ${s.models_nophoto}`, href: "/admin/model" },
    { k: "Foto katalog & portofolio", v: s.photos, hint: usage[0] ? `Database: ${usage[0].size} / 500 MB` : "Kelola foto →", href: "/admin/model" },
  ];
  const todo = [
    !s.wa_set && { text: "Nomor WhatsApp admin belum diisi — tombol WhatsApp di website belum aktif.", href: "/admin/situs" },
    s.no_price > 0 && { text: `${s.no_price} material aktif belum punya harga (tampil "Harga menyusul").`, href: "/admin/material" },
    s.unassigned > 0 && { text: `${s.unassigned} kecamatan dilayani belum masuk zona (ongkos dikonfirmasi admin).`, href: "/admin/zona" },
    s.models_nophoto > 0 && { text: `${s.models_nophoto} model belum punya foto (belum bisa tampil di website).`, href: "/admin/model" },
  ].filter(Boolean) as { text: string; href: string }[];

  return (
    <>
      <PageHead crumb="RINGKASAN" title={`Halo, ${admin.name ?? "Admin"}`} sub="Lead dan permintaan service terbaru, serta hal yang masih perlu dilengkapi." />
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(190px,100%),1fr))] gap-3.5">
        {stats.map((x) => (
          <Link key={x.k} href={x.href} className="a-card flex flex-col gap-1.5 p-[18px] hover:bg-white/60">
            <span className="text-[13px] text-muted-2">{x.k}</span>
            <span className="text-[30px] font-extrabold">{x.v}</span>
            <span className="text-[13px] font-semibold text-wood-dark">{x.hint}</span>
          </Link>
        ))}
      </div>
      {todo.length > 0 && (
        <div className="a-card flex flex-col gap-2 border-[#EBD9B8] bg-[#FFF9EE] p-5">
          <span className="text-base font-extrabold">Perlu dilengkapi</span>
          {todo.map((t) => (
            <Link key={t.text} href={t.href} className="flex items-start gap-2 text-sm text-body hover:text-wood-dark"><span aria-hidden>•</span>{t.text}</Link>
          ))}
        </div>
      )}
      <div className="flex flex-wrap gap-5">
        <div className="a-card flex flex-[1_1_360px] flex-col gap-1.5 p-5">
          <div className="flex items-center justify-between pb-1.5"><span className="text-base font-extrabold">Lead konsultasi terbaru</span><Link href="/admin/lead" className="text-sm font-semibold text-wood-dark">Semua →</Link></div>
          {leads.length === 0 && <span className="py-3 text-sm text-muted-2">Belum ada lead.</span>}
          {leads.map((l) => (
            <Link key={l.id} href={`/admin/lead?id=${l.id}`} className="flex flex-wrap justify-between gap-3 border-t border-[#EFEAE2] px-1.5 py-2.5 text-sm hover:bg-[#FBF6EF]">
              <div className="flex min-w-0 flex-col gap-0.5">
                <span className="font-bold">{l.code} {l.name ? `· ${l.name}` : ""}</span>
                <span className="truncate text-muted-2">{l.room ?? l.item ?? "-"} · {fmtDate(l.created_at)}</span>
              </div>
              <div className="flex flex-col items-end gap-1">
                <span className="font-bold">{l.total !== null ? rp(l.total) : "Menyusul"}</span>
                <Pill status={l.status} label={LEAD_LABEL[l.status]} />
              </div>
            </Link>
          ))}
        </div>
        <div className="a-card flex flex-[1_1_360px] flex-col gap-1.5 p-5">
          <div className="flex items-center justify-between pb-1.5"><span className="text-base font-extrabold">Permintaan service</span><Link href="/admin/service" className="text-sm font-semibold text-wood-dark">Semua →</Link></div>
          {svcs.length === 0 && <span className="py-3 text-sm text-muted-2">Belum ada permintaan service.</span>}
          {svcs.map((r) => (
            <Link key={r.id} href={`/admin/service?id=${r.id}`} className="flex flex-wrap justify-between gap-3 border-t border-[#EFEAE2] px-1.5 py-2.5 text-sm hover:bg-[#FBF6EF]">
              <div className="flex min-w-0 flex-col gap-0.5">
                <span className="font-bold">{r.code} · {r.name}</span>
                <span className="truncate text-muted-2">{r.item ?? "-"} · Kec. {r.kec}</span>
              </div>
              <Pill status={r.status} />
            </Link>
          ))}
        </div>
      </div>
    </>
  );
}

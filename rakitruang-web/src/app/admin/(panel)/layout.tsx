import type { Metadata } from "next";
import { AdminNav } from "@/components/admin/AdminNav";
import { logout } from "@/lib/actions/auth";
import { requireAdmin } from "@/lib/auth";
import { sql } from "@/lib/db";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: { default: "Panel Admin", template: "%s · Admin Rakit Ruang" }, robots: { index: false, follow: false } };

export default async function PanelLayout({ children }: LayoutProps<"/admin">) {
  const admin = await requireAdmin();
  const [b] = await sql()<{ service: number; lead: number }[]>`
    select (select count(*) from service_requests where status = 'baru')::int as service,
           (select count(*) from consultations where status = 'baru')::int as lead`;
  return (
    <div className="flex min-h-dvh bg-adm-bg font-admin text-adm-ink">
      <AdminNav email={admin.email} badges={b} logout={logout} />
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="lg:hidden" />
        <main className="pb-safe mx-auto flex w-full max-w-[1200px] flex-1 flex-col gap-6 px-4 pt-5 sm:px-6 lg:px-[4%] lg:pt-7">{children}</main>
      </div>
    </div>
  );
}

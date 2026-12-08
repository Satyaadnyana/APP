import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ActionForm, SubmitButton } from "@/components/admin/forms";
import { Mark } from "@/components/site";
import { login } from "@/lib/actions/auth";
import { getAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Masuk Admin", robots: { index: false, follow: false } };

export default async function LoginPage() {
  if (await getAdmin().catch(() => null)) redirect("/admin");
  return (
    <div className="flex min-h-dvh items-center justify-center bg-adm-ink px-[5%] py-8 font-admin">
      <div className="flex w-full max-w-[420px] flex-col gap-5 rounded-3xl bg-adm-bg p-7 sm:p-9">
        <div className="flex items-center gap-2.5">
          <Mark size={26} />
          <div className="flex flex-col"><span className="font-extrabold">RAKIT RUANG</span><span className="text-xs tracking-[0.14em] text-muted-2">PANEL ADMIN</span></div>
        </div>
        <h1 className="text-[26px] font-extrabold">Masuk</h1>
        <ActionForm action={login}>
          <label className="lbl">Email
            <input name="email" type="email" required autoComplete="username" placeholder="admin@rakitruangstudio.com" className="field bg-white" />
          </label>
          <label className="lbl">Kata sandi
            <input name="password" type="password" required autoComplete="current-password" placeholder="••••••••" className="field bg-white" />
          </label>
          <SubmitButton className="w-full rounded-full bg-adm-ink py-4 text-base font-bold text-adm-bg disabled:opacity-60" pendingText="Memeriksa…">Masuk ke panel</SubmitButton>
        </ActionForm>
        <span className="text-[13px] leading-normal text-muted-2">Hanya akun yang terdaftar di tabel admins yang bisa masuk. Akun dibuat di Supabase, tidak ada pendaftaran publik.</span>
      </div>
    </div>
  );
}

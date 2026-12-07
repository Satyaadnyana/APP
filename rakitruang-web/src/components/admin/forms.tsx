"use client";

import { useActionState, useEffect, useRef, useState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import type { ActionState } from "@/lib/form";

type Action = (prev: ActionState, fd: FormData) => Promise<ActionState>;

export function SubmitButton({ children, className = "a-btn", pendingText = "Menyimpan…" }: { children: ReactNode; className?: string; pendingText?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={className} disabled={pending} aria-disabled={pending}>
      {pending ? pendingText : children}
    </button>
  );
}

export function Message({ state }: { state: ActionState }) {
  if (!state) return null;
  if (state.error) return <p role="alert" className="rounded-xl bg-[#FBEDE7] px-3.5 py-2.5 text-sm font-semibold text-danger">{state.error}</p>;
  if (state.ok) return <p role="status" className="rounded-xl bg-[#E3F1E9] px-3.5 py-2.5 text-sm font-semibold text-wa">{state.ok}</p>;
  return null;
}

/** Form yang memanggil Server Action dan menampilkan pesan error/berhasil. */
export function ActionForm({ action, children, className = "flex flex-col gap-4", resetOnOk = false }: {
  action: Action; children: ReactNode; className?: string; resetOnOk?: boolean;
}) {
  const [state, formAction] = useActionState(action, undefined);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (resetOnOk && state?.ok) ref.current?.reset();
  }, [state, resetOnOk]);
  return (
    <form ref={ref} action={formAction} className={className}>
      <Message state={state} />
      {children}
    </form>
  );
}

/** Tombol kecil satu-klik (jadikan cover, geser, dll). Error tampil sebagai tooltip merah. */
export function MiniAction({ action, fields, children, className = "a-chip", disabled }: {
  action: Action; fields: Record<string, string | number>; children: ReactNode; className?: string; disabled?: boolean;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  return (
    <form action={formAction} className="contents">
      {Object.entries(fields).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      <button type="submit" className={className} disabled={disabled || pending} title={state?.error}>
        {pending ? "…" : children}
      </button>
      {state?.error && <span role="alert" className="basis-full text-xs font-semibold text-danger">{state.error}</span>}
    </form>
  );
}

/** Hapus dengan konfirmasi di dalam halaman (bukan dialog browser). */
export function DeleteButton({ action, fields, label = "Hapus", title = "Hapus data ini?", description, className }: {
  action: Action; fields: Record<string, string | number>; label?: string; title?: string; description?: ReactNode; className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState(async (prev: ActionState, fd: FormData) => {
    const result = await action(prev, fd);
    if (result?.ok) setOpen(false);
    return result;
  }, undefined);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={className ?? "py-2 text-sm font-bold text-danger"}>{label}</button>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center" onClick={() => setOpen(false)}>
          <div role="dialog" aria-modal="true" className="w-full max-w-sm rounded-2xl bg-white p-5 font-admin shadow-xl" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-base font-extrabold text-adm-ink">{title}</h3>
            <div className="mt-2 text-sm text-body">{description ?? "Data akan dihapus. Salinannya tetap tercatat di log audit database."}</div>
            {state?.error && <p className="mt-3 rounded-lg bg-[#FBEDE7] px-3 py-2 text-sm text-danger">{state.error}</p>}
            <form action={formAction} className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              {Object.entries(fields).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
              <button type="button" className="rounded-full border-[1.5px] border-adm-field px-5 py-2.5 text-sm font-bold" onClick={() => setOpen(false)}>Batal</button>
              <button type="submit" className="rounded-full bg-danger px-5 py-2.5 text-sm font-bold text-white" disabled={pending}>{pending ? "Menghapus…" : "Ya, hapus"}</button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}

/** Input rupiah: tampil "3.300.000" saat diketik, server membuang titik. */
export function MoneyInput({ name, defaultValue, placeholder = "0", className = "field-sm", ariaLabel }: {
  name: string; defaultValue?: number | null; placeholder?: string; className?: string; ariaLabel?: string;
}) {
  const fmt = (v: string) => {
    const d = v.replace(/\D/g, "");
    return d ? Number(d).toLocaleString("id-ID") : "";
  };
  const [val, setVal] = useState(defaultValue != null ? fmt(String(defaultValue)) : "");
  return (
    <div className="relative">
      <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-muted-2">Rp</span>
      <input name={name} inputMode="numeric" autoComplete="off" aria-label={ariaLabel} className={`${className} pl-10 tabular-nums`} value={val} placeholder={placeholder} onChange={(e) => setVal(fmt(e.target.value))} />
    </div>
  );
}

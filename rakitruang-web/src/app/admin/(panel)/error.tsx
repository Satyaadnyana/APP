"use client";

export default function AdminError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="a-card flex flex-col gap-3 p-6">
      <h1 className="text-xl font-extrabold">Halaman gagal dimuat</h1>
      <p className="text-sm text-body">Biasanya karena koneksi database (cek DATABASE_URL / migrasi 07) atau Supabase sedang di-pause. Detail ada di log server.</p>
      {error.digest && <code className="text-xs text-muted-2">Kode: {error.digest}</code>}
      <button onClick={reset} className="a-btn self-start">Coba lagi</button>
    </div>
  );
}

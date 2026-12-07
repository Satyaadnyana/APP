"use client";

import Link from "next/link";

export default function Error({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-cream px-6 text-center text-ink">
      <h1 className="font-serif text-3xl font-medium">Maaf, halaman sedang bermasalah.</h1>
      <p className="max-w-md text-muted">Coba muat ulang sebentar lagi. Kalau masih terjadi, hubungi kami lewat Instagram atau WhatsApp.</p>
      <div className="flex gap-3">
        <button onClick={reset} className="btn-dark">Coba lagi</button>
        <Link href="/" className="btn-outline">Ke awal</Link>
      </div>
    </main>
  );
}

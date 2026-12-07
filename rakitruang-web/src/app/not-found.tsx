import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-cream px-6 text-center text-ink">
      <h1 className="font-serif text-3xl font-medium">Halaman tidak ditemukan</h1>
      <Link href="/" className="btn-dark">Kembali ke awal</Link>
    </main>
  );
}

import Link from 'next/link';

export function NotFoundBody() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-24 text-center">
      <p className="kicker text-ember">404</p>
      <h1 className="headline mt-3 text-4xl font-bold">Halaman tidak ditemukan</h1>
      <p className="mt-4 text-muted">Tautan mungkin salah ketik atau berita sudah tidak tersedia di edisi ini.</p>
      <div className="mt-8 flex justify-center gap-3">
        <Link href="/" className="rounded-full bg-ink px-5 py-2 text-sm font-semibold text-white">Ke beranda</Link>
        <Link href="/post" className="rounded-full border border-rule px-5 py-2 text-sm font-semibold">Berita terbaru</Link>
      </div>
    </div>
  );
}

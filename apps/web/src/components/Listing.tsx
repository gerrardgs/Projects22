import Link from 'next/link';
import type { ArticleView } from '@/lib/types';
import { BannerSlot } from './Ads';
import { MostRead } from './MostRead';
import { Story } from './Story';

// Shared layout for category, latest, and search listings: lead + grid + list + sidebar.
export function Listing({ title, intro, items, mostRead, page, pages, basePath, now }: {
  title: string; intro?: string; items: ArticleView[]; mostRead: ArticleView[];
  page: number; pages: number; basePath: string; now: number;
}) {
  const [lead, ...rest] = items;
  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <header className="mb-8 border-b-4 border-ink pb-4">
        <h1 className="flex items-center gap-3 text-4xl font-black uppercase tracking-tight md:text-5xl">
          <span className="inline-block h-8 w-2 bg-ember" aria-hidden="true" />{title}
        </h1>
        {intro && <p className="mt-2 text-muted">{intro}</p>}
      </header>
      {!lead ? (
        <p className="py-16 text-center text-muted">Belum ada berita di sini.</p>
      ) : (
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-8">
            {page === 1 ? (
              <>
                <Story a={lead} variant="hero" now={now} />
                <div className="mt-8 grid gap-6 sm:grid-cols-2">
                  {rest.slice(0, 4).map((a) => <Story key={a.id} a={a} variant="card" now={now} />)}
                </div>
                <ul className="mt-8 space-y-5 border-t border-rule pt-6">
                  {rest.slice(4).map((a) => <li key={a.id}><Story a={a} variant="row" now={now} /></li>)}
                </ul>
              </>
            ) : (
              <ul className="space-y-5">
                {items.map((a) => <li key={a.id}><Story a={a} variant="row" now={now} /></li>)}
              </ul>
            )}
            {pages > 1 && (
              <nav className="mt-10 flex items-center justify-between border-t border-rule pt-4 text-sm font-semibold" aria-label="Halaman">
                {page > 1 ? <Link href={`${basePath}?page=${page - 1}`} className="hover:text-ember">← Sebelumnya</Link> : <span />}
                <span className="text-muted">Halaman {page} dari {pages}</span>
                {page < pages ? <Link href={`${basePath}?page=${page + 1}`} className="hover:text-ember">Berikutnya →</Link> : <span />}
              </nav>
            )}
          </div>
          <aside className="space-y-8 lg:col-span-4">
            <MostRead items={mostRead} />
            <BannerSlot code="medium-rectangle" />
          </aside>
        </div>
      )}
    </div>
  );
}

export function pageParam(v: string | string[] | undefined): number {
  const n = Number(Array.isArray(v) ? v[0] : v);
  return Number.isInteger(n) && n > 0 ? n : 1;
}

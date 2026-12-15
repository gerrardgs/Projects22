import Link from 'next/link';
import type { ArticleView, Category, Tenant } from '@/lib/types';
import { articlePath, categoryPath, pagePath } from '@/lib/url-contract';
import { todayLong } from '@/lib/format';

const PRIMARY_NAV = [29, 9, 10, 14, 15, 13, 16, 17, 27, 23, 19];

export function Header({ tenant, tenants, categories }: { tenant: Tenant; tenants: Tenant[]; categories: Category[] }) {
  const byId = new Map(categories.map((c) => [c.id, c]));
  const primary = PRIMARY_NAV.map((id) => byId.get(id)).filter(Boolean) as Category[];
  const rest = categories.filter((c) => !PRIMARY_NAV.includes(c.id));
  return (
    <header className="border-b border-rule bg-paper">
      <div className="bg-night text-[12px] text-white/75">
        <div className="mx-auto flex h-8 max-w-7xl items-center justify-between gap-4 px-4">
          <span className="truncate capitalize">{todayLong()}</span>
          <nav className="flex items-center gap-4" aria-label="Jaringan Lentera">
            <details className="relative">
              <summary className="cursor-pointer list-none whitespace-nowrap hover:text-white">
                Edisi: <span className="font-semibold text-white">{tenant.displayName}</span> ▾
              </summary>
              <ul className="absolute right-0 z-40 mt-2 w-56 rounded-md border border-white/10 bg-night-2 p-2 shadow-xl">
                {tenants.map((t) => (
                  <li key={t.id} className={`rounded px-2 py-1 ${t.id === tenant.id ? 'bg-white/10 font-semibold text-white' : ''}`}>{t.displayName}</li>
                ))}
              </ul>
            </details>
            <Link href="/category/37/EPaper" className="whitespace-nowrap rounded-sm bg-ember px-2 py-0.5 font-semibold text-white">E-Paper</Link>
          </nav>
        </div>
      </div>

      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4">
        <details className="relative md:hidden">
          <summary className="list-none cursor-pointer p-1" aria-label="Menu">
            <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
          </summary>
          <div className="absolute left-0 top-10 z-30 grid w-64 grid-cols-2 gap-2 rounded-md border border-rule bg-paper p-4 shadow-xl">
            {categories.map((c) => (
              <Link key={c.id} href={categoryPath(c)} className="text-sm font-medium hover:text-ember">{c.name}</Link>
            ))}
          </div>
        </details>

        <Link href="/" className="group flex items-baseline gap-1.5">
          <span className="relative text-[1.9rem] font-black leading-none tracking-tight md:text-[2.3rem]">
            LENTERA
            <span className="absolute -right-2.5 -top-1 h-2.5 w-2.5 rounded-full bg-amber" aria-hidden="true" />
          </span>
          <span className="headline text-xl italic text-ember md:text-2xl">
            {tenant.code === 'today' ? 'today' : tenant.displayName.replace('Lentera ', '').toLowerCase()}
          </span>
          <span className="sr-only">, ke beranda</span>
        </Link>

        <form action="/search" className="flex items-center" role="search">
          <label htmlFor="q" className="sr-only">Cari berita</label>
          <input id="q" name="q" placeholder="Cari berita…" className="hidden w-48 rounded-l-full border border-rule bg-paper-2 px-4 py-1.5 text-sm outline-none focus:border-ink md:block lg:w-64" />
          <button className="rounded-full bg-ink p-2 text-white md:rounded-l-none md:rounded-r-full md:px-3" aria-label="Cari">
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.5"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          </button>
        </form>
      </div>

      <nav className="border-t border-rule" aria-label="Kategori">
        <div className="no-scrollbar mx-auto flex max-w-7xl items-center gap-5 overflow-x-auto px-4 text-[0.9rem] font-semibold">
          <Link href="/post" className="shrink-0 py-2.5 hover:text-ember">Terbaru</Link>
          {primary.map((c) => (
            <Link key={c.id} href={categoryPath(c)} className="shrink-0 py-2.5 hover:text-ember">{c.name}</Link>
          ))}
          <details className="relative hidden shrink-0 md:block">
            <summary className="cursor-pointer list-none py-2.5 hover:text-ember">Lainnya ▾</summary>
            <div className="absolute right-0 z-30 grid w-72 grid-cols-2 gap-2 rounded-md border border-rule bg-paper p-4 font-medium shadow-xl">
              {rest.map((c) => (
                <Link key={c.id} href={categoryPath(c)} className="text-sm hover:text-ember">{c.name}</Link>
              ))}
            </div>
          </details>
        </div>
      </nav>
    </header>
  );
}

export function Ticker({ items }: { items: ArticleView[] }) {
  if (!items.length) return null;
  const loop = [...items, ...items];
  return (
    <div className="ticker border-b border-rule bg-paper-2">
      <div className="mx-auto flex max-w-7xl items-center gap-3 px-4">
        <span className="kicker shrink-0 bg-ember px-2 py-1 text-white">Terkini</span>
        <div className="relative flex-1 overflow-hidden py-2">
          <ul className="ticker-track flex gap-10 whitespace-nowrap text-sm">
            {loop.map((a, i) => (
              <li key={`${a.id}-${i}`} aria-hidden={i >= items.length}>
                <Link href={articlePath(a)} tabIndex={i >= items.length ? -1 : 0} className="hover:underline">
                  <span className="mr-2 text-ember">●</span>{a.title}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

export function AdSlot({ w, h, className = '' }: { w: number; h: number; className?: string }) {
  return (
    <div className={`ad-slot relative grid place-items-center border border-dashed border-rule bg-paper-2 text-[11px] uppercase tracking-widest text-muted ${className}`}
      style={{ ['--ad-w' as string]: w, ['--ad-h' as string]: h }}>
      <span>Iklan · {w} x {h}</span>
    </div>
  );
}

export function Footer({ tenant, tenants, categories, sample, iklanPage }: {
  tenant: Tenant; tenants: Tenant[]; categories: Category[]; sample: boolean; iklanPage?: { id: number; slug: string };
}) {
  return (
    <footer className="mt-16 bg-night text-white/80">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 md:grid-cols-4">
        <div>
          <div className="text-2xl font-black text-white">LENTERA <span className="headline italic text-amber">{tenant.code === 'today' ? 'today' : ''}</span></div>
          <p className="mt-3 text-sm leading-relaxed">{tenant.tagline ? `${tenant.tagline}. ` : ''}Bagian dari jaringan Lentera Media Group.</p>
          {sample && (
            <p className="mt-4 rounded border border-amber/40 bg-amber/10 p-3 text-xs text-amber">
              Prototipe. Seluruh artikel adalah konten contoh fiktif, bukan berita sungguhan.
            </p>
          )}
        </div>
        <div className="md:col-span-2">
          <h3 className="kicker mb-3 text-white">Kanal</h3>
          <ul className="grid grid-cols-2 gap-x-6 gap-y-1.5 text-sm sm:grid-cols-3">
            {categories.map((c) => (
              <li key={c.id}><Link href={categoryPath(c)} className="hover:text-white hover:underline">{c.name}</Link></li>
            ))}
          </ul>
        </div>
        <div>
          <h3 className="kicker mb-3 text-white">Jaringan</h3>
          <ul className="space-y-1.5 text-sm">
            {tenants.map((t) => <li key={t.id}>{t.displayName}</li>)}
          </ul>
          {iklanPage && <Link href={pagePath(iklanPage)} className="mt-4 inline-block text-sm font-semibold text-amber hover:underline">Pasang iklan →</Link>}
        </div>
      </div>
      <div className="border-t border-white/10 py-4 text-center text-xs text-white/50">
        © {new Date().getFullYear()} Lentera Media Group. Pedoman Media Siber dan Kode Etik Jurnalistik berlaku.
      </div>
    </footer>
  );
}

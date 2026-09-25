import { Footer, Header, Ticker } from './Chrome';
import { currentTenant } from '@/lib/current';
import { repo, usingSampleData } from '@/lib/repo';

// Public chrome (header, breaking ticker, footer). Used by the (site) layout and the global 404.
export async function SiteShell({ children }: { children: React.ReactNode }) {
  const tenant = await currentTenant();
  const r = repo();
  const [tenants, categories, ticker, pages] = await Promise.all([
    r.tenants(), r.categories(), r.latest(tenant.id, { limit: 8 }), r.pages(tenant.id),
  ]);
  return (
    <>
      <a href="#konten" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:bg-ink focus:p-2 focus:text-white">
        Langsung ke konten
      </a>
      <Header tenant={tenant} tenants={tenants} categories={categories} />
      <Ticker items={ticker} />
      <main id="konten">{children}</main>
      <Footer tenant={tenant} tenants={tenants} categories={categories} sample={usingSampleData()}
        iklanPage={pages.find((p) => p.slug === 'Iklan')} />
    </>
  );
}

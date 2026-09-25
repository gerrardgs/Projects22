import { currentOrigin, currentTenant } from '@/lib/current';
import { repo } from '@/lib/repo';
import { POSTS_PER_SITEMAP, xml } from '@/lib/sitemap';

// F-09: a real <sitemapindex> (the legacy site listed child sitemaps inside a <urlset>).
export async function GET() {
  const tenant = await currentTenant();
  const origin = await currentOrigin();
  const total = await repo().countLatest(tenant.id);
  const files = ['sitemap-posts/pages.xml'];
  for (let i = 1; i <= Math.max(1, Math.ceil(total / POSTS_PER_SITEMAP)); i++) files.push(`sitemap-posts/${i}.xml`);
  const body = files.map((f) => `<sitemap><loc>${origin}/${f}</loc></sitemap>`).join('');
  return xml(`<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${body}</sitemapindex>`);
}

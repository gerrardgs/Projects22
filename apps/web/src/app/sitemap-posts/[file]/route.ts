import { currentOrigin, currentTenant } from '@/lib/current';
import { repo } from '@/lib/repo';
import { POSTS_PER_SITEMAP, urlset, xml } from '@/lib/sitemap';
import { articlePath, categoryPath, pagePath } from '@/lib/url-contract';

// /sitemap-posts/pages.xml: home, index, categories, static pages.
// /sitemap-posts/{n}.xml: articles whose primary domain is this tenant (canonical URLs only).
export async function GET(_req: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  const tenant = await currentTenant();
  const origin = await currentOrigin();
  const r = repo();

  if (file === 'pages.xml') {
    const [cats, pages] = await Promise.all([r.categories(), r.pages(tenant.id)]);
    const paths = ['/', '/post', ...cats.map(categoryPath), ...pages.map(pagePath)];
    return xml(urlset(paths.map((p) => ({ loc: origin + p }))));
  }

  const m = /^(\d+)\.xml$/.exec(file);
  if (!m) return new Response('Not found', { status: 404 });
  const n = Number(m[1]);
  const items = await r.latest(tenant.id, { limit: POSTS_PER_SITEMAP, offset: (n - 1) * POSTS_PER_SITEMAP });
  if (!items.length) return new Response('Not found', { status: 404 });
  // Articles shown here but owned by another domain are left to that domain's sitemap.
  const own = items.filter((a) => a.primaryTenantId === tenant.id);
  return xml(urlset(own.map((a) => ({ loc: origin + articlePath(a), lastmod: a.publishedAt }))));
}

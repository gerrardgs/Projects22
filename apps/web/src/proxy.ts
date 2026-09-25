import { NextResponse, type NextRequest } from 'next/server';
import { repo } from '@/lib/repo';
import { isAlias, tenantForHost } from '@/lib/tenant';
import { articlePath, categoryPath, pagePath, reelPath, resolve } from '@/lib/url-contract';

// BR-01 lives here: Next.js redirect helpers only emit 307/308, the contract requires 301.
// next.config.ts sets skipTrailingSlashRedirect so trailing slashes also reach this code.
export async function proxy(req: NextRequest) {
  const host = req.headers.get('host');
  const r = repo();
  const tenant = await tenantForHost(r, host);
  if (!tenant) return new NextResponse('Domain tidak dikenal', { status: 404 });

  const { pathname, search } = req.nextUrl;
  if (isAlias(tenant, host)) {
    return NextResponse.redirect(`https://${tenant.hostname}${pathname}${search}`, 301);
  }

  const decision = await resolve(pathname, {
    article: async (id) => {
      const a = await r.article(tenant.id, id);
      return a ? { canonicalPath: articlePath(a) } : null;
    },
    category: async (id) => {
      const c = await r.category(id);
      return c ? { canonicalPath: categoryPath(c) } : null;
    },
    page: async (id) => {
      const p = await r.page(tenant.id, id);
      return p ? { canonicalPath: pagePath(p) } : null;
    },
    reel: async (id) => {
      const a = await r.article(tenant.id, id);
      return a && a.kind === 'reel' ? { canonicalPath: reelPath(a) } : null;
    },
    legacyUrl: (path) => r.legacyUrl(tenant.id, path),
  });

  if (decision.status === 301) {
    return NextResponse.redirect(new URL(decision.location + search, req.url), 301);
  }
  if (pathname.length > 1 && pathname.endsWith('/')) {
    return NextResponse.redirect(new URL(pathname.replace(/\/+$/, '') + search, req.url), 301);
  }

  // Pages read the tenant from this header; always overwritten so clients cannot spoof it.
  const headers = new Headers(req.headers);
  headers.set('x-tenant-code', tenant.code);
  return NextResponse.next({ request: { headers } });
}

// Excluded: framework assets, SEO files, the JSON API, the News Center, and local media.
// Those routes do their own auth and never need the legacy URL contract.
export const config = {
  matcher: ['/((?!_next/|favicon.ico|robots.txt|sitemap|api/|admin|media/).*)'],
};

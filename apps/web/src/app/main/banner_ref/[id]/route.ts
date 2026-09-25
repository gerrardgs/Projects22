import { NextResponse, type NextRequest } from 'next/server';
import { repo } from '@/lib/repo';

// Legacy ad click link /main/banner_ref/{id} (observed 25 Sep 2026; the old page only ran
// history.back()). Now: count the click, then 302 to the advertiser, or back to the referrer.
// 302, not 301: the target of a banner changes over time and must not be cached by browsers.
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const banner = /^\d{1,9}$/.test(id) ? await repo().recordBannerClick(Number(id)) : null;
  const referer = req.headers.get('referer');
  const sameSite = referer && URL.canParse(referer) && new URL(referer).host === req.headers.get('host');
  const target = banner?.targetUrl ?? (sameSite ? referer! : new URL('/', req.url).toString());
  const res = NextResponse.redirect(target, 302);
  res.headers.set('cache-control', 'no-store');
  res.headers.set('x-robots-tag', 'noindex');
  return res;
}

import type { MetadataRoute } from 'next';
import { currentOrigin } from '@/lib/current';

// F-09: robots.txt advertises the sitemap. News Center and API are kept out of crawlers, as the live
// robots.txt does for its admin paths (observed 15 Dec 2026).
export default async function robots(): Promise<MetadataRoute.Robots> {
  const origin = await currentOrigin();
  return { rules: { userAgent: '*', allow: '/', disallow: ['/search', '/admin', '/api/'] }, sitemap: `${origin}/sitemap.xml` };
}

import type { MetadataRoute } from 'next';
import { currentOrigin } from '@/lib/current';

// F-09: robots.txt now advertises the sitemap (the legacy file was empty).
export default async function robots(): Promise<MetadataRoute.Robots> {
  const origin = await currentOrigin();
  return { rules: { userAgent: '*', allow: '/', disallow: ['/search'] }, sitemap: `${origin}/sitemap.xml` };
}

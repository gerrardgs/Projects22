import { NextResponse, type NextRequest } from 'next/server';
import { mediaBaseUrl } from '@/lib/storage';

// Legacy images are also served from https://lenteratoday.com/upload/... (observed 25 Sep 2026:
// 28 references on the homepage, 26 on an article page). The folder is copied to the bucket
// under the key prefix "upload/" (tools/media-copy --prefix upload/), and this route answers a
// single 301 to the same file on the media host, so old <img> tags keep working.
export async function GET(req: NextRequest) {
  const base = mediaBaseUrl();
  const target = base.startsWith('http') ? `${base}${req.nextUrl.pathname}` : new URL(`${base}${req.nextUrl.pathname}`, req.url).toString();
  return NextResponse.redirect(target, 301);
}

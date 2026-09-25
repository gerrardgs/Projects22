import { NextResponse } from 'next/server';
import { readLocal, storageDriver } from '@/lib/storage';

// Serves files of the local development storage driver. In production media is served by
// Cloudflare R2 at cdn.lentera.co and this route answers 404.
export async function GET(_req: Request, { params }: { params: Promise<{ key: string[] }> }) {
  if (storageDriver() !== 'local') return new NextResponse('Not found', { status: 404 });
  const key = (await params).key.map(decodeURIComponent).join('/');
  let file = null;
  try { file = await readLocal(key); } catch { file = null; }
  if (!file) return new NextResponse('Not found', { status: 404 });
  return new NextResponse(new Uint8Array(file.body), {
    headers: { 'content-type': file.type, 'cache-control': 'public, max-age=31536000, immutable', 'x-content-type-options': 'nosniff' },
  });
}

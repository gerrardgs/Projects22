import { NextResponse, type NextRequest } from 'next/server';
import { problem } from '@/lib/api';
import { ALLOWED_UPLOADS, storageDriver, verifyLocalUpload, writeLocal } from '@/lib/storage';

// Local development driver: accepts the HMAC-signed PUT issued by /api/v1/media/uploads.
export async function PUT(req: NextRequest, { params }: { params: Promise<{ key: string[] }> }) {
  if (storageDriver() !== 'local') return problem(404, 'not-found', 'Driver lokal tidak aktif');
  const key = (await params).key.map(decodeURIComponent).join('/');
  const sp = req.nextUrl.searchParams;
  const ct = sp.get('ct') ?? '';
  if (!verifyLocalUpload(key, sp.get('exp') ?? '0', ct, sp.get('sig') ?? '') || req.headers.get('content-type') !== ct) {
    return problem(403, 'bad-signature', 'Tanda tangan unggahan tidak valid atau kedaluwarsa');
  }
  const body = Buffer.from(await req.arrayBuffer());
  if (body.length > ALLOWED_UPLOADS[ct].maxBytes) return problem(413, 'too-large', 'Berkas terlalu besar');
  await writeLocal(key, body);
  return new NextResponse(null, { status: 200 });
}

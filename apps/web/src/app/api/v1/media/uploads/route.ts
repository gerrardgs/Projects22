import { NextResponse } from 'next/server';
import { handler, readJson, ApiError } from '@/lib/api';
import { ALLOWED_UPLOADS, mediaUrl, newObjectKey, uploadTarget } from '@/lib/storage';
import { repo } from '@/lib/repo';

// Returns a short-lived signed PUT target (R2 presigned URL, or the local driver in development).
// The browser uploads directly to storage; the app server never proxies large files.
export const POST = handler({ roles: ['admin', 'redaktur', 'wartawan', 'iklan'] }, async ({ req, auth }) => {
  const { contentType, size } = await readJson<{ contentType?: string; size?: number }>(req);
  const rule = contentType ? ALLOWED_UPLOADS[contentType] : undefined;
  if (!rule) throw new ApiError(415, 'unsupported-type', 'Tipe berkas tidak diizinkan', `Diizinkan: ${Object.keys(ALLOWED_UPLOADS).join(', ')}`);
  if (!Number.isInteger(size) || size! < 1 || size! > rule.maxBytes) throw new ApiError(413, 'too-large', 'Ukuran berkas tidak valid', `Maksimal ${rule.maxBytes} byte`);
  const key = newObjectKey(contentType!);
  await repo().recordMedia({ objectKey: key, mimeType: contentType!, byteSize: size!, uploadedBy: auth.user.id });
  return NextResponse.json({ key, upload: uploadTarget(key, contentType!, req.nextUrl.origin), publicUrl: mediaUrl(key) }, { status: 201 });
});

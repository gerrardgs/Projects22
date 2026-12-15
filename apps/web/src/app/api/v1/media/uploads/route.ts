import { NextResponse } from 'next/server';
import { handler, readJson, ApiError } from '@/lib/api';
import { ALLOWED_UPLOADS, mediaUrl, newObjectKey, uploadTarget } from '@/lib/storage';
import { repo } from '@/lib/repo';

// Returns a short-lived signed PUT target (R2 presigned URL, or the local driver in development).
// The browser uploads directly to storage; the app server never proxies large files.
// Central assets: the browser sends the file's SHA-256. When the same file is already in the central
// store, its existing key is returned and nothing is uploaded, so every domain links one file.
export const POST = handler({ roles: ['admin', 'redaktur', 'wartawan', 'iklan'] }, async ({ req, auth }) => {
  const { contentType, size, sha256 } = await readJson<{ contentType?: string; size?: number; sha256?: string }>(req);
  const rule = contentType ? ALLOWED_UPLOADS[contentType] : undefined;
  if (!rule) throw new ApiError(415, 'unsupported-type', 'Tipe berkas tidak diizinkan', `Diizinkan: ${Object.keys(ALLOWED_UPLOADS).join(', ')}`);
  if (!Number.isInteger(size) || size! < 1 || size! > rule.maxBytes) throw new ApiError(413, 'too-large', 'Ukuran berkas tidak valid', `Maksimal ${rule.maxBytes} byte`);
  if (sha256 !== undefined && !/^[0-9a-f]{64}$/.test(sha256)) throw new ApiError(400, 'bad-hash', 'SHA-256 tidak valid', '64 karakter hex huruf kecil');
  if (sha256) {
    const existing = await repo().mediaBySha256(sha256);
    if (existing && existing.mimeType === contentType) {
      return NextResponse.json({ key: existing.objectKey, reused: true, publicUrl: mediaUrl(existing.objectKey) });
    }
  }
  const key = newObjectKey(contentType!);
  await repo().recordMedia({ objectKey: key, mimeType: contentType!, byteSize: size!, uploadedBy: auth.user.id, sha256: sha256 ?? null });
  return NextResponse.json({ key, reused: false, upload: uploadTarget(key, contentType!, req.nextUrl.origin), publicUrl: mediaUrl(key) }, { status: 201 });
});

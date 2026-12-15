import { NextResponse } from 'next/server';
import { handler, ApiError } from '@/lib/api';
import { mediaUrl } from '@/lib/storage';
import { repo } from '@/lib/repo';

// Central media library: newest first, so editors on any domain reuse a file instead of uploading it again.
// GET /api/v1/media?type=image|video&before={id}
export const GET = handler({ roles: ['admin', 'redaktur', 'wartawan', 'iklan'] }, async ({ req }) => {
  const type = req.nextUrl.searchParams.get('type') ?? 'image';
  if (type !== 'image' && type !== 'video') throw new ApiError(400, 'bad-type', 'Tipe tidak dikenal', 'image atau video');
  const before = req.nextUrl.searchParams.get('before');
  const beforeId = before === null ? undefined : Number(before);
  if (beforeId !== undefined && !(Number.isInteger(beforeId) && beforeId > 0)) throw new ApiError(400, 'bad-cursor', 'Kursor tidak valid');
  const items = await repo().listMedia({ mimePrefix: `${type}/`, limit: 24, beforeId });
  return NextResponse.json({
    items: items.map((m) => ({ ...m, publicUrl: mediaUrl(m.objectKey) })),
    next: items.length === 24 ? items[items.length - 1].id : null,
  });
});

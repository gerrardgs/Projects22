import { NextResponse } from 'next/server';
import { handler, intParam, readJson, ApiError } from '@/lib/api';
import { assertAdAccess, saveBanner } from '@/lib/admin/service';
import { repo } from '@/lib/repo';
import type { Banner } from '@/lib/types';

export const PATCH = handler<{ id: string }>({ roles: ['admin', 'iklan'] }, async ({ req, params, auth }) => {
  const id = intParam(params.id);
  const b = await repo().banner(id);
  if (!b) throw new ApiError(404, 'not-found', 'Banner tidak ditemukan');
  assertAdAccess(auth.user, b.tenantId);
  return NextResponse.json(await saveBanner(b.tenantId, await readJson<Partial<Banner>>(req), id));
});

import { NextResponse } from 'next/server';
import { handler, readJson, ApiError } from '@/lib/api';
import { addRedirect } from '@/lib/admin/service';
import { invalidateCache, repo } from '@/lib/repo';
import type { Redirect } from '@/lib/types';

const tenantOf = async (code: string | null) => {
  const t = code ? await repo().tenantByCode(code) : null;
  if (!t) throw new ApiError(400, 'invalid-param', 'tenant wajib diisi dengan kode domain yang dikenal');
  return t;
};

export const GET = handler({ roles: ['admin'] }, async ({ req }) =>
  NextResponse.json(await repo().redirects((await tenantOf(req.nextUrl.searchParams.get('tenant'))).id)));

export const POST = handler({ roles: ['admin'] }, async ({ req }) => {
  const b = await readJson<{ tenant?: string; legacyPath?: string; targetPath?: string; source?: Redirect['source'] }>(req);
  const t = await tenantOf(b.tenant ?? null);
  const r: Redirect = { tenantId: t.id, legacyPath: String(b.legacyPath ?? ''), targetPath: String(b.targetPath ?? ''), source: b.source ?? 'manual' };
  if (!['sitemap', 'gsc', 'log', 'manual'].includes(r.source)) throw new ApiError(422, 'validation', 'source tidak valid');
  await addRedirect(r);
  return NextResponse.json(r, { status: 201 });
});

export const DELETE = handler({ roles: ['admin'] }, async ({ req }) => {
  const sp = req.nextUrl.searchParams;
  const t = await tenantOf(sp.get('tenant'));
  const ok = await repo().deleteRedirect(t.id, sp.get('legacyPath') ?? '');
  if (!ok) throw new ApiError(404, 'not-found', 'Redirect tidak ditemukan');
  await invalidateCache([t.id]);
  return new NextResponse(null, { status: 204 });
});

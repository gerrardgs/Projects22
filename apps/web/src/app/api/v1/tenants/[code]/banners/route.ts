import { NextResponse } from 'next/server';
import { handler, readJson, ApiError } from '@/lib/api';
import { assertAdAccess, saveBanner } from '@/lib/admin/service';
import { repo } from '@/lib/repo';
import type { Banner } from '@/lib/types';

type P = { code: string };
const tenantOf = async (code: string) => {
  const t = await repo().tenantByCode(code);
  if (!t) throw new ApiError(404, 'not-found', 'Domain tidak dikenal');
  return t;
};

export const GET = handler<P>({ roles: ['admin', 'iklan'] }, async ({ params, auth }) => {
  const t = await tenantOf(params.code);
  assertAdAccess(auth.user, t.id);
  return NextResponse.json(await repo().banners(t.id));
});

export const POST = handler<P>({ roles: ['admin', 'iklan'] }, async ({ req, params, auth }) => {
  const t = await tenantOf(params.code);
  assertAdAccess(auth.user, t.id);
  return NextResponse.json(await saveBanner(t.id, await readJson<Partial<Banner>>(req)), { status: 201 });
});

import { NextResponse } from 'next/server';
import { handler, readJson, ApiError } from '@/lib/api';
import { saveBanner } from '@/lib/admin/service';
import { repo } from '@/lib/repo';
import type { Banner } from '@/lib/types';

type P = { code: string };
const tenantOf = async (code: string) => {
  const t = await repo().tenantByCode(code);
  if (!t) throw new ApiError(404, 'not-found', 'Domain tidak dikenal');
  return t;
};

export const GET = handler<P>({ roles: ['admin', 'iklan'] }, async ({ params }) =>
  NextResponse.json(await repo().banners((await tenantOf(params.code)).id)));

export const POST = handler<P>({ roles: ['admin', 'iklan'] }, async ({ req, params }) =>
  NextResponse.json(await saveBanner((await tenantOf(params.code)).id, await readJson<Partial<Banner>>(req)), { status: 201 }));

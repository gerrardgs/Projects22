import { NextResponse } from 'next/server';
import { handler, readJson, ApiError } from '@/lib/api';
import { saveAdSlots } from '@/lib/admin/service';
import { repo } from '@/lib/repo';

type P = { code: string };
const tenantOf = async (code: string) => {
  const t = await repo().tenantByCode(code);
  if (!t) throw new ApiError(404, 'not-found', 'Domain tidak dikenal');
  return t;
};

export const GET = handler<P>({ roles: ['admin', 'iklan'] }, async ({ params }) =>
  NextResponse.json(await repo().adSlots((await tenantOf(params.code)).id)));

export const PUT = handler<P>({ roles: ['admin', 'iklan'] }, async ({ req, params }) =>
  NextResponse.json(await saveAdSlots((await tenantOf(params.code)).id, await readJson(req))));

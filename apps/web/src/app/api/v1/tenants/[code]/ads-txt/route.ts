import { NextResponse } from 'next/server';
import { handler, readJson, ApiError } from '@/lib/api';
import { assertAdAccess, saveAdsTxt } from '@/lib/admin/service';
import { repo } from '@/lib/repo';

// ads.txt of one domain; the public file is served by app/ads.txt/route.ts on that domain only.
type P = { code: string };
const tenantOf = async (code: string) => {
  const t = await repo().tenantByCode(code);
  if (!t) throw new ApiError(404, 'not-found', 'Domain tidak dikenal');
  return t;
};

export const GET = handler<P>({ roles: ['admin', 'iklan'] }, async ({ params, auth }) => {
  const t = await tenantOf(params.code);
  assertAdAccess(auth.user, t.id);
  return NextResponse.json({ text: await repo().adsTxt(t.id) });
});

export const PUT = handler<P>({ roles: ['admin', 'iklan'] }, async ({ req, params, auth }) => {
  const t = await tenantOf(params.code);
  assertAdAccess(auth.user, t.id);
  const { text } = await readJson<{ text?: unknown }>(req);
  return NextResponse.json({ text: await saveAdsTxt(t.id, text) });
});

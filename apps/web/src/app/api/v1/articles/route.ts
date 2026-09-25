import { NextResponse } from 'next/server';
import { handler, readJson, ApiError } from '@/lib/api';
import { createDraft, type DraftInput } from '@/lib/admin/service';
import { articleJson } from '@/lib/admin/serialize';
import { repo } from '@/lib/repo';
import type { ArticleStatus } from '@/lib/types';

const STATUSES: ArticleStatus[] = ['draft', 'review', 'published', 'unpublished'];

// GET /api/v1/articles?status=&tenant=&q=&cursor=&limit=   (cursor = id of the last item seen)
export const GET = handler({}, async ({ req, auth }) => {
  const sp = req.nextUrl.searchParams;
  const store = repo();
  const limit = Math.min(Math.max(Number(sp.get('limit') ?? 20) || 20, 1), 100);
  const status = sp.get('status') as ArticleStatus | null;
  if (status && !STATUSES.includes(status)) throw new ApiError(400, 'invalid-param', 'status tidak valid');
  const cursor = sp.get('cursor');
  if (cursor && !/^\d+$/.test(cursor)) throw new ApiError(400, 'invalid-param', 'cursor tidak valid');
  const tenants = await store.tenants();
  const tenantCode = sp.get('tenant');
  const tenant = tenantCode ? tenants.find((t) => t.code === tenantCode) : undefined;
  if (tenantCode && !tenant) throw new ApiError(400, 'invalid-param', 'tenant tidak dikenal');
  const items = await store.adminArticles({
    limit, status: status ?? undefined, tenantId: tenant?.id, q: sp.get('q')?.slice(0, 100) || undefined,
    cursor: cursor ? Number(cursor) : undefined,
    authorId: auth.user.role === 'wartawan' ? auth.user.id : undefined, // wartawan only see their own
  });
  return NextResponse.json({
    items: items.map((a) => articleJson(a, tenants)),
    nextCursor: items.length === limit ? String(items[items.length - 1].id) : null,
  });
});

export const POST = handler({ roles: ['admin', 'redaktur', 'wartawan'] }, async ({ req, auth }) => {
  const a = await createDraft(auth.user, await readJson<DraftInput>(req));
  return NextResponse.json(articleJson(a, await repo().tenants()), { status: 201, headers: { location: `/api/v1/articles/${a.id}` } });
});

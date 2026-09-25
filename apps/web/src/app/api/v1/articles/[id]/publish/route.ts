import { NextResponse } from 'next/server';
import { handler, intParam, readJson } from '@/lib/api';
import { publish } from '@/lib/admin/service';
import { articleJson } from '@/lib/admin/serialize';
import { repo } from '@/lib/repo';

// Body: { "tenants": ["today", "regional-1"], "primary": "today" }
export const POST = handler<{ id: string }>({ roles: ['admin', 'redaktur'] }, async ({ req, auth, params }) =>
  NextResponse.json(articleJson(await publish(auth.user, intParam(params.id), await readJson(req)), await repo().tenants())));

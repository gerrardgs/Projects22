import { NextResponse } from 'next/server';
import { handler, intParam, readJson } from '@/lib/api';
import { setTenants } from '@/lib/admin/service';
import { articleJson } from '@/lib/admin/serialize';
import { repo } from '@/lib/repo';

// Replaces the old "sync" button (BR-04). Body: { "tenants": ["today", "regional-2"] }
export const PUT = handler<{ id: string }>({ roles: ['admin', 'redaktur'] }, async ({ req, auth, params }) =>
  NextResponse.json(articleJson(await setTenants(auth.user, intParam(params.id), await readJson(req)), await repo().tenants())));

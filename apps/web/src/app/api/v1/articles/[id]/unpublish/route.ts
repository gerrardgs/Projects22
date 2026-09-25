import { NextResponse } from 'next/server';
import { handler, intParam } from '@/lib/api';
import { unpublish } from '@/lib/admin/service';
import { articleJson } from '@/lib/admin/serialize';
import { repo } from '@/lib/repo';

export const POST = handler<{ id: string }>({ roles: ['admin', 'redaktur'] }, async ({ auth, params }) =>
  NextResponse.json(articleJson(await unpublish(auth.user, intParam(params.id)), await repo().tenants())));

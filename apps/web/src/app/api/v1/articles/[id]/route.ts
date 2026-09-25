import { NextResponse } from 'next/server';
import { handler, intParam, readJson } from '@/lib/api';
import { getForEdit, updateDraft, type DraftInput } from '@/lib/admin/service';
import { articleJson } from '@/lib/admin/serialize';
import { repo } from '@/lib/repo';

type P = { id: string };

export const GET = handler<P>({}, async ({ auth, params }) =>
  NextResponse.json(articleJson(await getForEdit(auth.user, intParam(params.id)), await repo().tenants())));

export const PATCH = handler<P>({ roles: ['admin', 'redaktur', 'wartawan'] }, async ({ req, auth, params }) =>
  NextResponse.json(articleJson(await updateDraft(auth.user, intParam(params.id), await readJson<DraftInput>(req)), await repo().tenants())));

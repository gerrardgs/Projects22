import { NextResponse } from 'next/server';
import { handler, readJson, ApiError } from '@/lib/api';
import { hashPassword } from '@/lib/auth/password';
import { publicUser } from '@/lib/auth/session';
import { repo } from '@/lib/repo';
import type { Role } from '@/lib/types';

const ROLES: Role[] = ['admin', 'redaktur', 'wartawan', 'iklan'];

export const GET = handler({ roles: ['admin'] }, async () => NextResponse.json((await repo().users()).map(publicUser)));

export const POST = handler({ roles: ['admin'] }, async ({ req }) => {
  const b = await readJson<{ email?: string; displayName?: string; role?: Role; password?: string; tenant?: string }>(req);
  const email = String(b.email ?? '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new ApiError(422, 'validation', 'Email tidak valid');
  if (!b.role || !ROLES.includes(b.role)) throw new ApiError(422, 'validation', 'Peran tidak valid');
  const name = String(b.displayName ?? '').trim();
  if (name.length < 2 || name.length > 120) throw new ApiError(422, 'validation', 'Nama 2-120 karakter');
  if (typeof b.password !== 'string' || b.password.length < 12) throw new ApiError(422, 'validation', 'Password minimal 12 karakter');
  // Optional domain scope: an 'iklan' account of one cabang manages that domain's ads only (lib/ads.ts).
  let tenantId: number | null = null;
  if (b.tenant) {
    if (b.role !== 'iklan') throw new ApiError(422, 'validation', 'Batas domain hanya untuk peran iklan');
    const t = await repo().tenantByCode(String(b.tenant));
    if (!t) throw new ApiError(422, 'validation', 'Domain tidak dikenal');
    tenantId = t.id;
  }
  if (await repo().userByEmail(email)) throw new ApiError(409, 'duplicate', 'Email sudah terdaftar');
  const u = await repo().createUser({ email, displayName: name, role: b.role, passwordHash: await hashPassword(b.password), isActive: true, tenantId });
  return NextResponse.json(publicUser(u), { status: 201 });
});

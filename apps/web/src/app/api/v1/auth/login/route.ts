import { NextResponse } from 'next/server';
import { handler, readJson, ApiError } from '@/lib/api';
import { burnPasswordTime, verifyPassword } from '@/lib/auth/password';
import { publicUser, requiresMfa, startSession } from '@/lib/auth/session';
import { repo } from '@/lib/repo';

const MAX_FAILS = 5;
const LOCK_MS = 15 * 60_000;

export const POST = handler({ auth: false }, async ({ req }) => {
  const { email, password } = await readJson<{ email?: string; password?: string }>(req);
  if (typeof email !== 'string' || typeof password !== 'string' || password.length > 200) {
    throw new ApiError(400, 'validation', 'Email dan password wajib diisi');
  }
  const store = repo();
  const user = await store.userByEmail(email.trim());
  const denied = () => new ApiError(401, 'invalid-credentials', 'Email atau password salah');
  if (!user || !user.isActive) {
    await burnPasswordTime(password); // same cost as a real check: no user enumeration by timing
    throw denied();
  }
  if (user.lockedUntil && Date.parse(user.lockedUntil) > Date.now()) {
    throw new ApiError(429, 'locked', 'Akun dikunci sementara', `Coba lagi setelah ${new Date(user.lockedUntil).toISOString()}`);
  }
  if (!(await verifyPassword(password, user.passwordHash))) {
    const fails = user.failedLogins + 1;
    await store.updateUser(user.id, { failedLogins: fails, lockedUntil: fails >= MAX_FAILS ? new Date(Date.now() + LOCK_MS).toISOString() : null });
    throw denied();
  }
  await store.updateUser(user.id, { failedLogins: 0, lockedUntil: null, lastLoginAt: new Date().toISOString() });
  const mfa = requiresMfa(user.role);
  const session = await startSession(user, !mfa);
  return NextResponse.json({
    user: publicUser(user),
    next: !mfa ? 'done' : user.totpEnabled ? 'mfa' : 'enroll',
    csrfToken: session.csrfToken,
  });
});

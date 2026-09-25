import { NextResponse } from 'next/server';
import { handler, readJson, ApiError } from '@/lib/api';
import { decrypt } from '@/lib/auth/crypto';
import { verifyTotp } from '@/lib/auth/totp';
import { endSession, publicUser, startSession } from '@/lib/auth/session';
import { repo } from '@/lib/repo';

const MAX_FAILS = 5;
const LOCK_MS = 15 * 60_000;

export const POST = handler({ mfa: false }, async ({ req, auth }) => {
  const { code } = await readJson<{ code?: string }>(req);
  const store = repo();
  const user = auth.user;
  if (!user.totpSecretEnc) throw new ApiError(409, 'not-enrolled', 'Mulai pendaftaran 2FA lebih dulu');
  if (user.lockedUntil && Date.parse(user.lockedUntil) > Date.now()) throw new ApiError(429, 'locked', 'Akun dikunci sementara');
  if (!verifyTotp(decrypt(user.totpSecretEnc), String(code ?? ''))) {
    const fails = user.failedLogins + 1;
    await store.updateUser(user.id, { failedLogins: fails, lockedUntil: fails >= MAX_FAILS ? new Date(Date.now() + LOCK_MS).toISOString() : null });
    throw new ApiError(401, 'invalid-code', 'Kode 2FA salah');
  }
  const updated = await store.updateUser(user.id, { totpEnabled: true, failedLogins: 0, lockedUntil: null });
  // Privilege changed: rotate the session token and CSRF token.
  await endSession();
  const session = await startSession(updated, true);
  return NextResponse.json({ user: publicUser(updated), csrfToken: session.csrfToken });
});

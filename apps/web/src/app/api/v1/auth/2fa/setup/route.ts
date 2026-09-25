import { NextResponse } from 'next/server';
import { handler, ApiError } from '@/lib/api';
import { encrypt } from '@/lib/auth/crypto';
import { newTotpSecret, otpauthUri } from '@/lib/auth/totp';
import { repo } from '@/lib/repo';

// Starts enrollment: a new secret is stored encrypted but not enabled until /verify succeeds.
export const POST = handler({ mfa: false }, async ({ auth }) => {
  if (auth.user.totpEnabled) throw new ApiError(409, 'already-enrolled', '2FA sudah aktif');
  const secret = newTotpSecret();
  await repo().updateUser(auth.user.id, { totpSecretEnc: encrypt(secret), totpEnabled: false });
  return NextResponse.json({ secret, otpauthUri: otpauthUri(secret, auth.user.email) });
});

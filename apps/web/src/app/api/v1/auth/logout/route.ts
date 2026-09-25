import { NextResponse } from 'next/server';
import { handler } from '@/lib/api';
import { endSession } from '@/lib/auth/session';

export const POST = handler({ mfa: false }, async () => {
  await endSession();
  return new NextResponse(null, { status: 204 });
});

import { NextResponse } from 'next/server';
import { handler } from '@/lib/api';
import { publicUser } from '@/lib/auth/session';

export const GET = handler({ mfa: false }, async ({ auth }) =>
  NextResponse.json({ user: publicUser(auth.user), mfaPassed: auth.session.mfaPassed, csrfToken: auth.session.csrfToken }));

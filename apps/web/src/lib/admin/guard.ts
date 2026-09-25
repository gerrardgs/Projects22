import { redirect } from 'next/navigation';
import { currentAuth, requiresMfa, type Auth } from '../auth/session';
import type { Role } from '../types';

// Server-side gate for every admin page. The API enforces the same rules independently.
export async function requireAuth(roles?: Role[]): Promise<Auth> {
  const auth = await currentAuth();
  if (!auth) redirect('/admin/login');
  if (requiresMfa(auth.user.role) && !auth.session.mfaPassed) redirect('/admin/login?step=mfa');
  if (roles && !roles.includes(auth.user.role)) redirect('/admin?denied=1');
  return auth;
}

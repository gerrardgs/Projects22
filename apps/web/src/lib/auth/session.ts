import { cookies, headers } from 'next/headers';
import { repo } from '../repo';
import type { Role, Session, User } from '../types';
import { randomToken, sha256Hex } from './crypto';

// Session cookie: random 256-bit token, only its SHA-256 is stored (sessions.token_sha256).
// HttpOnly, SameSite=Lax, Secure on HTTPS (with the __Host- prefix, which forbids Domain and
// forces Path=/). Absolute lifetime 12 h, idle timeout 2 h.
const ABSOLUTE_MS = 12 * 3600_000;
const IDLE_MS = 2 * 3600_000;
const TOUCH_MS = 60_000;

export const MFA_ROLES: Role[] = ['admin', 'redaktur'];
export const requiresMfa = (role: Role) => MFA_ROLES.includes(role);

async function isHttps() {
  const h = await headers();
  const proto = h.get('x-forwarded-proto');
  if (proto) return proto === 'https';
  const host = h.get('host') ?? '';
  return !(host.startsWith('localhost') || host.startsWith('127.0.0.1') || host.includes('.localhost'));
}
const cookieName = (secure: boolean) => (secure ? '__Host-lentera_admin' : 'lentera_admin');

export async function startSession(user: User, mfaPassed: boolean): Promise<Session> {
  const token = randomToken(32);
  const now = Date.now();
  const s: Session = {
    tokenHash: sha256Hex(token), userId: user.id, csrfToken: randomToken(32), mfaPassed,
    createdAt: new Date(now).toISOString(), lastSeenAt: new Date(now).toISOString(), expiresAt: new Date(now + ABSOLUTE_MS).toISOString(),
  };
  await repo().purgeExpired(s.createdAt); // cheap, indexed; runs on every login
  await repo().createSession(s);
  const secure = await isHttps();
  (await cookies()).set(cookieName(secure), token, { httpOnly: true, secure, sameSite: 'lax', path: '/', maxAge: ABSOLUTE_MS / 1000 });
  return s;
}

export type Auth = { session: Session; user: User };

export async function currentAuth(): Promise<Auth | null> {
  const jar = await cookies();
  const token = jar.get(cookieName(await isHttps()))?.value;
  if (!token) return null;
  const hash = sha256Hex(token);
  const store = repo();
  const s = await store.session(hash);
  if (!s) return null;
  const now = Date.now();
  if (Date.parse(s.expiresAt) < now || Date.parse(s.lastSeenAt) + IDLE_MS < now) {
    await store.deleteSession(hash);
    return null;
  }
  const user = await store.userById(s.userId);
  if (!user || !user.isActive) return null;
  if (Date.parse(s.lastSeenAt) + TOUCH_MS < now) await store.updateSession(hash, { lastSeenAt: new Date(now).toISOString() });
  return { session: s, user };
}

export async function endSession() {
  const secure = await isHttps();
  const jar = await cookies();
  const token = jar.get(cookieName(secure))?.value;
  if (token) await repo().deleteSession(sha256Hex(token));
  jar.delete(cookieName(secure));
}

export const publicUser = (u: User) => ({ id: u.id, email: u.email, displayName: u.displayName, role: u.role, totpEnabled: u.totpEnabled, tenantId: u.tenantId });

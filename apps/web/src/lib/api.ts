import { NextResponse, type NextRequest } from 'next/server';
import { currentAuth, requiresMfa, type Auth } from './auth/session';
import { safeEqual, sha256Hex } from './auth/crypto';
import { repo } from './repo';
import type { Role } from './types';

// Errors are RFC 9457 problem details (application/problem+json).
export class ApiError extends Error {
  constructor(public status: number, public type: string, public title: string, public detail?: string) {
    super(title);
  }
}

export function problem(status: number, type: string, title: string, detail?: string, instance?: string) {
  return NextResponse.json(
    { type: `https://lenteratoday.com/problems/${type}`, title, status, ...(detail ? { detail } : {}), ...(instance ? { instance } : {}) },
    { status, headers: { 'content-type': 'application/problem+json', 'cache-control': 'no-store' } },
  );
}

const MAX_BODY = 1024 * 1024;
export async function readJson<T>(req: NextRequest): Promise<T> {
  const text = await req.text();
  if (text.length > MAX_BODY) throw new ApiError(413, 'too-large', 'Body terlalu besar');
  try {
    return (text ? JSON.parse(text) : {}) as T;
  } catch {
    throw new ApiError(400, 'invalid-json', 'Body bukan JSON yang valid');
  }
}

type Options = { roles?: Role[]; mfa?: boolean; auth?: boolean };
type Ctx<P> = { req: NextRequest; auth: Auth; params: P };

// Wraps a route handler with: session check, MFA gate, role check, CSRF (header token + Origin)
// for state-changing methods, Idempotency-Key replay for POST, and problem+json errors.
// Authorization lives here in every handler, not in the proxy (docs/API.md D.1).
export function handler<P = Record<string, string>>(opts: Options, fn: (c: Ctx<P>) => Promise<Response>) {
  return async (req: NextRequest, ctx: { params: Promise<P> }) => {
    const instance = req.nextUrl.pathname;
    try {
      // Cross-site form posts (login CSRF included) are rejected by Origin before anything else.
      const mutating = !['GET', 'HEAD', 'OPTIONS'].includes(req.method);
      const origin = req.headers.get('origin');
      const originHost = origin ? (URL.canParse(origin) ? new URL(origin).host : 'invalid') : null;
      if (mutating && originHost !== null && originHost !== req.headers.get('host')) {
        return problem(403, 'bad-origin', 'Origin tidak cocok', undefined, instance);
      }
      const auth = await currentAuth();
      if (opts.auth !== false && !auth) return problem(401, 'unauthenticated', 'Perlu login', undefined, instance);
      if (auth) {
        if (opts.mfa !== false && requiresMfa(auth.user.role) && !auth.session.mfaPassed) {
          return problem(403, 'mfa-required', 'Verifikasi 2FA diperlukan', undefined, instance);
        }
        if (opts.roles && !opts.roles.includes(auth.user.role)) {
          return problem(403, 'forbidden', 'Peran tidak diizinkan', `Butuh salah satu peran: ${opts.roles.join(', ')}`, instance);
        }
        // Endpoints open to anonymous callers (login, view beacon) rely on the Origin check only.
        if (mutating && opts.auth !== false && !safeEqual(req.headers.get('x-csrf-token') ?? '', auth.session.csrfToken)) {
          return problem(403, 'csrf', 'Token CSRF tidak valid', undefined, instance);
        }
      }
      // Scoped to method + path so one key cannot replay a response from another endpoint.
      const rawKey = req.method === 'POST' && auth ? req.headers.get('idempotency-key') : null;
      const key = rawKey ? sha256Hex(`${req.method} ${instance} ${rawKey}`) : null;
      if (key) {
        const prev = await repo().idempotency(auth!.user.id, key);
        if (prev) return NextResponse.json(prev.body, { status: prev.status, headers: { 'idempotent-replayed': 'true' } });
      }
      const res = await fn({ req, auth: auth as Auth, params: await ctx.params });
      if (key && res.status < 500) {
        const body = await res.clone().json().catch(() => null);
        await repo().saveIdempotency(auth!.user.id, key, res.status, body);
      }
      res.headers.set('cache-control', 'no-store');
      return res;
    } catch (e) {
      if (e instanceof ApiError) return problem(e.status, e.type, e.title, e.detail, instance);
      console.error(e);
      return problem(500, 'internal', 'Kesalahan server', undefined, instance);
    }
  };
}

export const intParam = (v: string, name = 'id') => {
  if (!/^\d{1,12}$/.test(v)) throw new ApiError(400, 'invalid-param', `Parameter ${name} tidak valid`);
  return Number(v);
};

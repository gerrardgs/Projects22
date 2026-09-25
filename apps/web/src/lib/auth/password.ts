import { randomBytes, scrypt as scryptCb, timingSafeEqual, type ScryptOptions } from 'node:crypto';

// scrypt with the OWASP Password Storage Cheat Sheet minimum: N=2^17, r=8, p=1.
// Stored as scrypt$<log2N>$<r>$<p>$<salt b64>$<hash b64> so parameters can be raised later.
const LOG_N = 17;
const R = 8;
const P = 1;
const KEYLEN = 32;

function scrypt(pw: string, salt: Buffer, keylen: number, opts: ScryptOptions): Promise<Buffer> {
  return new Promise((ok, fail) => scryptCb(pw, salt, keylen, opts, (e, k) => (e ? fail(e) : ok(k))));
}

const maxmem = (n: number, r: number) => 128 * n * r * 2; // Node default (32 MiB) is too small for N=2^17

export async function hashPassword(pw: string, logN = LOG_N): Promise<string> {
  if (pw.length < 12) throw new Error('password must be at least 12 characters');
  const salt = randomBytes(16);
  const N = 2 ** logN;
  const key = await scrypt(pw.normalize('NFKC'), salt, KEYLEN, { N, r: R, p: P, maxmem: maxmem(N, R) });
  return `scrypt$${logN}$${R}$${P}$${salt.toString('base64')}$${key.toString('base64')}`;
}

export async function verifyPassword(pw: string, stored: string | null): Promise<boolean> {
  const parts = stored?.split('$');
  if (!parts || parts.length !== 6 || parts[0] !== 'scrypt') return false;
  const [, logN, r, p, saltB64, hashB64] = parts;
  const N = 2 ** Number(logN);
  const expected = Buffer.from(hashB64, 'base64');
  const key = await scrypt(pw.normalize('NFKC'), Buffer.from(saltB64, 'base64'), expected.length, {
    N, r: Number(r), p: Number(p), maxmem: maxmem(N, Number(r)),
  });
  return timingSafeEqual(key, expected);
}

// Run a full hash on unknown users too, so response time does not reveal which emails exist.
let dummy: Promise<string> | null = null;
export async function burnPasswordTime(pw: string) {
  dummy ??= hashPassword('dummy-password-for-timing');
  await verifyPassword(pw, await dummy);
}

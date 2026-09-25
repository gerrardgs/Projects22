import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

export const sha256Hex = (s: string | Buffer) => createHash('sha256').update(s).digest('hex');
export const randomToken = (bytes = 32) => randomBytes(bytes).toString('base64url');

export function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

// APP_SECRET: 32+ random bytes (base64 or hex), required in production. Used to encrypt TOTP
// secrets at rest and to sign local media upload URLs.
let cachedKey: Buffer | null = null;
export function appKey(): Buffer {
  if (cachedKey) return cachedKey;
  const raw = process.env.APP_SECRET;
  if (!raw) {
    if (process.env.NODE_ENV === 'production' && !process.env.ALLOW_DEV_SECRET) {
      throw new Error('APP_SECRET is required in production');
    }
    cachedKey = createHash('sha256').update('lentera-dev-only-secret').digest();
    return cachedKey;
  }
  cachedKey = createHash('sha256').update(raw).digest(); // normalise any length to 32 bytes
  return cachedKey;
}

// AES-256-GCM. Output: base64(iv[12] | tag[16] | ciphertext).
export function encrypt(plain: string, key = appKey()): string {
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', key, iv, { authTagLength: 16 });
  const ct = Buffer.concat([c.update(plain, 'utf8'), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), ct]).toString('base64');
}

export function decrypt(blob: string, key = appKey()): string {
  const b = Buffer.from(blob, 'base64');
  // authTagLength pins the tag to 16 bytes; without it Node accepts truncated tags (weaker forgery bound).
  const d = createDecipheriv('aes-256-gcm', key, b.subarray(0, 12), { authTagLength: 16 });
  d.setAuthTag(b.subarray(12, 28));
  return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8');
}

export const hmacHex = (data: string, key = appKey()) => createHmac('sha256', key).update(data).digest('hex');

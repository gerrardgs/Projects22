import { randomBytes } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, normalize, sep } from 'node:path';
import { hmacHex, safeEqual } from '../auth/crypto';
import { presignUrl } from './sigv4';

// Media storage.
//   R2 driver:    R2_ENDPOINT, R2_BUCKET, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, MEDIA_BASE_URL (https://cdn.lentera.co)
//   Local driver: used when R2 is not configured; files live in MEDIA_LOCAL_DIR (default .media)
//                 and are served by /media/[...key]. Upload URLs are HMAC-signed and expire.

export const ALLOWED_UPLOADS: Record<string, { ext: string; maxBytes: number }> = {
  'image/jpeg': { ext: 'jpg', maxBytes: 10 * 1024 * 1024 },
  'image/png': { ext: 'png', maxBytes: 10 * 1024 * 1024 },
  'image/webp': { ext: 'webp', maxBytes: 10 * 1024 * 1024 },
  'video/mp4': { ext: 'mp4', maxBytes: 200 * 1024 * 1024 },
  'application/pdf': { ext: 'pdf', maxBytes: 50 * 1024 * 1024 },
};
const EXT_TYPES: Record<string, string> = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif', mp4: 'video/mp4', pdf: 'application/pdf', svg: 'image/svg+xml' };

const r2 = () => {
  const e = process.env;
  return e.R2_ENDPOINT && e.R2_BUCKET && e.R2_ACCESS_KEY_ID && e.R2_SECRET_ACCESS_KEY
    ? { endpoint: e.R2_ENDPOINT, bucket: e.R2_BUCKET, creds: { accessKeyId: e.R2_ACCESS_KEY_ID, secretAccessKey: e.R2_SECRET_ACCESS_KEY } }
    : null;
};
export const storageDriver = () => (r2() ? 'r2' : 'local');
export const mediaBaseUrl = () => (process.env.MEDIA_BASE_URL ?? (r2() ? 'https://cdn.lentera.co' : '/media')).replace(/\/$/, '');
export const mediaUrl = (key: string | null) =>
  key ? `${mediaBaseUrl()}/${key.split('/').map(encodeURIComponent).join('/')}` : null;

// New keys follow the legacy CDN layout: c/newscenter/news/{yymm}/{random}.{ext}
export function newObjectKey(contentType: string, now = new Date()) {
  const yymm = now.toISOString().slice(2, 4) + now.toISOString().slice(5, 7);
  const folder = contentType === 'video/mp4' ? 'reels' : 'news';
  return `c/newscenter/${folder}/${yymm}/${randomBytes(15).toString('base64url')}.${ALLOWED_UPLOADS[contentType].ext}`;
}

export function uploadTarget(key: string, contentType: string, origin: string, expiresIn = 600) {
  const cfg = r2();
  if (cfg) {
    const url = presignUrl({ method: 'PUT', endpoint: cfg.endpoint, bucket: cfg.bucket, key, creds: cfg.creds, expiresIn, signHeaders: { 'content-type': contentType } });
    return { method: 'PUT' as const, url, headers: { 'content-type': contentType } };
  }
  const exp = Math.floor(Date.now() / 1000) + expiresIn;
  const sig = hmacHex(`${key}|${exp}|${contentType}`);
  const url = `${origin}/api/v1/media/local/${key.split('/').map(encodeURIComponent).join('/')}?exp=${exp}&ct=${encodeURIComponent(contentType)}&sig=${sig}`;
  return { method: 'PUT' as const, url, headers: { 'content-type': contentType } };
}

const localDir = () => process.env.MEDIA_LOCAL_DIR ?? join(process.cwd(), '.media');
function localPath(key: string): string {
  const root = normalize(localDir());
  const p = normalize(join(root, key));
  if (!p.startsWith(root + sep)) throw new Error('path escapes media root'); // blocks ../ traversal
  return p;
}

export function verifyLocalUpload(key: string, exp: string, ct: string, sig: string, nowSec = Date.now() / 1000) {
  if (!ALLOWED_UPLOADS[ct] || Number(exp) < nowSec) return false;
  return safeEqual(hmacHex(`${key}|${exp}|${ct}`), sig);
}

export async function writeLocal(key: string, body: Buffer) {
  const p = localPath(key);
  await mkdir(dirname(p), { recursive: true });
  await writeFile(p, body);
}

export async function readLocal(key: string): Promise<{ body: Buffer; type: string } | null> {
  try {
    const body = await readFile(localPath(key));
    return { body, type: EXT_TYPES[key.split('.').pop()!.toLowerCase()] ?? 'application/octet-stream' };
  } catch {
    return null;
  }
}

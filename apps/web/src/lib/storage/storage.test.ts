import { describe, expect, it } from 'vitest';
import { presignUrl } from './sigv4';
import { newObjectKey, verifyLocalUpload, uploadTarget, mediaUrl } from './index';
import { SIGV4_VECTORS as V } from '../../../../../tools/test/sigv4.test.mjs';

describe('presign port matches AWS SDK vectors', () => {
  it.each(V.cases as Array<{ key: string; presign: string }>)('$key', (c) => {
    const url = new URL(presignUrl({
      method: 'PUT', endpoint: V.endpoint, bucket: V.bucket, key: c.key, creds: V.creds, date: new Date(V.date), expiresIn: 900,
      signHeaders: { 'content-type': 'image/jpeg' }, extraQuery: { 'X-Amz-Content-Sha256': 'UNSIGNED-PAYLOAD', 'x-id': 'PutObject' },
    }));
    expect(url.searchParams.get('X-Amz-Signature')).toBe(c.presign);
  });
});

describe('local upload signing', () => {
  it('accepts the signed URL and rejects tampering or expiry', () => {
    const key = newObjectKey('image/jpeg', new Date('2026-09-25T08:00:00Z'));
    expect(key).toMatch(/^c\/newscenter\/news\/2609\/[A-Za-z0-9_-]{20}\.jpg$/);
    const u = new URL(uploadTarget(key, 'image/jpeg', 'http://localhost:3000').url);
    const exp = u.searchParams.get('exp')!, sig = u.searchParams.get('sig')!;
    expect(verifyLocalUpload(key, exp, 'image/jpeg', sig)).toBe(true);
    expect(verifyLocalUpload(key, exp, 'video/mp4', sig)).toBe(false);
    expect(verifyLocalUpload(key + 'x', exp, 'image/jpeg', sig)).toBe(false);
    expect(verifyLocalUpload(key, exp, 'image/jpeg', sig, Number(exp) + 1)).toBe(false);
    expect(verifyLocalUpload(key, exp, 'text/html', sig)).toBe(false);
  });
  it('builds public media URLs with encoded segments', () => {
    expect(mediaUrl('upload/WhatsApp Image 1.jpg')).toBe('/media/upload/WhatsApp%20Image%201.jpg');
    expect(mediaUrl(null)).toBeNull();
  });
});

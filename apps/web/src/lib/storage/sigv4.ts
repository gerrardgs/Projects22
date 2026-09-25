// TypeScript port of tools/lib/sigv4.mjs presignUrl. Must stay byte-for-byte equivalent;
// src/lib/storage/storage.test.ts checks it against the AWS SDK vectors in tools/test/sigv4.test.mjs.
import { createHash, createHmac } from 'node:crypto';

type Creds = { accessKeyId: string; secretAccessKey: string };

const sha256Hex = (d: string) => createHash('sha256').update(d).digest('hex');
const hmac = (k: string | Buffer, d: string) => createHmac('sha256', k).update(d).digest();
export const encodeRfc3986 = (s: string) =>
  encodeURIComponent(s).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
const canonicalPath = (key: string) => '/' + key.split('/').map(encodeRfc3986).join('/');
const canonicalQuery = (p: Record<string, string>) =>
  Object.keys(p).sort().map((k) => `${encodeRfc3986(k)}=${encodeRfc3986(p[k])}`).join('&');

export function presignUrl(o: {
  method: string; endpoint: string; bucket: string; key: string; creds: Creds; region?: string; service?: string;
  expiresIn?: number; date?: Date; signHeaders?: Record<string, string>; extraQuery?: Record<string, string>;
}): string {
  const region = o.region ?? 'auto';
  const service = o.service ?? 's3';
  const url = new URL(o.endpoint);
  const path = `/${o.bucket}${canonicalPath(o.key)}`;
  const amzDate = (o.date ?? new Date()).toISOString().replace(/[:-]|\.\d{3}/g, '');
  const day = amzDate.slice(0, 8);
  const headers: Record<string, string> = { host: url.host, ...(o.signHeaders ?? {}) };
  const lower = Object.fromEntries(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v.trim()]));
  const names = Object.keys(lower).sort();
  const query: Record<string, string> = {
    'X-Amz-Algorithm': 'AWS4-HMAC-SHA256',
    'X-Amz-Credential': `${o.creds.accessKeyId}/${day}/${region}/${service}/aws4_request`,
    'X-Amz-Date': amzDate,
    'X-Amz-Expires': String(o.expiresIn ?? 900),
    'X-Amz-SignedHeaders': names.join(';'),
    ...(o.extraQuery ?? {}),
  };
  const canonicalRequest = [o.method, path, canonicalQuery(query), names.map((n) => `${n}:${lower[n]}\n`).join(''), names.join(';'), 'UNSIGNED-PAYLOAD'].join('\n');
  const scope = `${day}/${region}/${service}/aws4_request`;
  const stringToSign = ['AWS4-HMAC-SHA256', amzDate, scope, sha256Hex(canonicalRequest)].join('\n');
  const key = hmac(hmac(hmac(hmac(`AWS4${o.creds.secretAccessKey}`, day), region), service), 'aws4_request');
  const signature = createHmac('sha256', key).update(stringToSign).digest('hex');
  return `${url.origin}${path}?${canonicalQuery({ ...query, 'X-Amz-Signature': signature })}`;
}

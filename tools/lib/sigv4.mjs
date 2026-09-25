// AWS Signature Version 4 for S3-compatible storage (Cloudflare R2 uses region "auto", service "s3").
// Zero dependencies. Verified against @smithy/signature-v4 (the signer inside AWS SDK v3) with
// fixed vectors in tools/test/sigv4.test.mjs.
import { createHash, createHmac } from 'node:crypto';

const sha256Hex = (data) => createHash('sha256').update(data).digest('hex');
const hmac = (key, data) => createHmac('sha256', key).update(data).digest();

export const encodeRfc3986 = (s) =>
  encodeURIComponent(s).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);

// S3 canonical URI: encode each segment once, keep the slashes.
const canonicalPath = (key) => '/' + key.split('/').map(encodeRfc3986).join('/');

const canonicalQuery = (params) =>
  Object.keys(params)
    .sort()
    .map((k) => `${encodeRfc3986(k)}=${encodeRfc3986(String(params[k]))}`)
    .join('&');

export function amzDates(date) {
  const amzDate = date.toISOString().replace(/[:-]|\.\d{3}/g, '');
  return { amzDate, day: amzDate.slice(0, 8) };
}

function signingKey(secret, day, region, service) {
  return hmac(hmac(hmac(hmac(`AWS4${secret}`, day), region), service), 'aws4_request');
}

function sign({ method, host, path, query, headers, payloadHash, creds, region, service, date }) {
  const { amzDate, day } = amzDates(date);
  const lower = Object.fromEntries(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), String(v).trim().replace(/\s+/g, ' ')]));
  const names = Object.keys(lower).sort();
  const canonicalHeaders = names.map((n) => `${n}:${lower[n]}\n`).join('');
  const signedHeaders = names.join(';');
  const canonicalRequest = [method, path, canonicalQuery(query), canonicalHeaders, signedHeaders, payloadHash].join('\n');
  const scope = `${day}/${region}/${service}/aws4_request`;
  const stringToSign = ['AWS4-HMAC-SHA256', amzDate, scope, sha256Hex(canonicalRequest)].join('\n');
  const signature = createHmac('sha256', signingKey(creds.secretAccessKey, day, region, service)).update(stringToSign).digest('hex');
  return { signature, signedHeaders, scope, amzDate, canonicalRequest };
}

// Presigned URL (query-string auth). Only "host" plus any headers passed in signHeaders are signed;
// the client must then send exactly those header values (e.g. content-type).
export function presignUrl({ method, endpoint, bucket, key, creds, region = 'auto', service = 's3', expiresIn = 900, date = new Date(), signHeaders = {}, extraQuery = {} }) {
  const url = new URL(endpoint);
  const path = `/${bucket}${canonicalPath(key)}`;
  const { amzDate, day } = amzDates(date);
  const headers = { host: url.host, ...signHeaders };
  const signedHeaderNames = Object.keys(headers).map((h) => h.toLowerCase()).sort().join(';');
  const query = {
    'X-Amz-Algorithm': 'AWS4-HMAC-SHA256',
    'X-Amz-Credential': `${creds.accessKeyId}/${day}/${region}/${service}/aws4_request`,
    'X-Amz-Date': amzDate,
    'X-Amz-Expires': String(expiresIn),
    'X-Amz-SignedHeaders': signedHeaderNames,
    ...extraQuery,
  };
  const { signature } = sign({ method, host: url.host, path, query, headers, payloadHash: 'UNSIGNED-PAYLOAD', creds, region, service, date });
  return `${url.origin}${path}?${canonicalQuery({ ...query, 'X-Amz-Signature': signature })}`;
}

// Header-based auth for server-side requests (PUT/HEAD/GET). Returns headers to send.
export function signRequest({ method, endpoint, bucket, key, creds, region = 'auto', service = 's3', date = new Date(), headers = {}, body }) {
  const url = new URL(endpoint);
  const path = `/${bucket}${canonicalPath(key)}`;
  const payloadHash = body === undefined ? sha256Hex('') : sha256Hex(body);
  const { amzDate } = amzDates(date);
  const all = { ...headers, host: url.host, 'x-amz-content-sha256': payloadHash, 'x-amz-date': amzDate };
  const { signature, signedHeaders, scope } = sign({ method, host: url.host, path, query: {}, headers: all, payloadHash, creds, region, service, date });
  const out = { ...all, authorization: `AWS4-HMAC-SHA256 Credential=${creds.accessKeyId}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}` };
  delete out.host; // fetch sets Host itself
  return { url: `${url.origin}${path}`, headers: out };
}

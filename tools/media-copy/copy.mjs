#!/usr/bin/env node
// Copies a LOCAL media folder (the copy handed over by the vendor, Gate 2 Jalur A) into an
// S3-compatible bucket (Cloudflare R2) with identical keys, verifying every object.
// Never point --src at the vendor's live bucket (M-06, docs/RULES.md section 3).
//
// Usage:
//   R2_ACCESS_KEY_ID=... R2_SECRET_ACCESS_KEY=... node media-copy/copy.mjs \
//     --src ./dump/media --endpoint https://<account>.r2.cloudflarestorage.com --bucket lentera-media \
//     [--prefix ''] [--concurrency 4] [--dry-run] [--out manifest.csv] [--sql media_assets.sql]
//
// Per file: sha256 + md5 are computed locally; HEAD skips objects whose ETag already equals md5
// (safe to resume); PUT is verified by comparing the returned ETag with md5 (single-part upload).
// Exit code 1 when any object fails or mismatches.

import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, sep, extname } from 'node:path';
import { signRequest } from '../lib/sigv4.mjs';
import { csvEscape, mapLimit, parseArgs } from '../lib/http.mjs';

const MIME = {
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.gif': 'image/gif', '.webp': 'image/webp',
  '.avif': 'image/avif', '.svg': 'image/svg+xml', '.mp4': 'video/mp4', '.webm': 'video/webm', '.pdf': 'application/pdf',
};

export function walk(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    if (name.startsWith('.')) continue; // .DS_Store and similar
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...walk(p));
    else out.push(p);
  }
  return out;
}

const args = parseArgs(process.argv.slice(2), {
  src: '', endpoint: '', bucket: '', prefix: '', concurrency: '4', 'dry-run': 'false', out: 'media-manifest.csv', sql: 'media-assets.sql',
});
if (!args.src || (!args.endpoint && args['dry-run'] !== 'true') || (!args.bucket && args['dry-run'] !== 'true')) {
  console.error('missing --src, --endpoint or --bucket');
  process.exit(2);
}
const creds = { accessKeyId: process.env.R2_ACCESS_KEY_ID ?? '', secretAccessKey: process.env.R2_SECRET_ACCESS_KEY ?? '' };
if (args['dry-run'] !== 'true' && (!creds.accessKeyId || !creds.secretAccessKey)) {
  console.error('missing R2_ACCESS_KEY_ID / R2_SECRET_ACCESS_KEY');
  process.exit(2);
}

const files = walk(args.src);
console.error(`files: ${files.length}${args['dry-run'] === 'true' ? ' (dry run)' : ''}`);

const results = await mapLimit(files, { concurrency: Number(args.concurrency), delayMs: 0 }, async (file) => {
  const key = args.prefix + relative(args.src, file).split(sep).join('/');
  const body = readFileSync(file);
  const sha256 = createHash('sha256').update(body).digest('hex');
  const md5 = createHash('md5').update(body).digest('hex');
  const mime = MIME[extname(file).toLowerCase()] ?? 'application/octet-stream';
  const row = { key, size: body.length, sha256, md5, mime, status: '', detail: '' };
  if (args['dry-run'] === 'true') return { ...row, status: 'planned' };
  try {
    const head = signRequest({ method: 'HEAD', endpoint: args.endpoint, bucket: args.bucket, key, creds });
    const h = await fetch(head.url, { method: 'HEAD', headers: head.headers });
    if (h.ok && h.headers.get('etag')?.replace(/"/g, '') === md5) return { ...row, status: 'present' };
    const put = signRequest({ method: 'PUT', endpoint: args.endpoint, bucket: args.bucket, key, creds, headers: { 'content-type': mime }, body });
    const r = await fetch(put.url, { method: 'PUT', headers: put.headers, body });
    if (!r.ok) return { ...row, status: 'error', detail: `HTTP ${r.status} ${(await r.text()).slice(0, 120)}` };
    const etag = r.headers.get('etag')?.replace(/"/g, '');
    return etag === md5 ? { ...row, status: 'uploaded' } : { ...row, status: 'mismatch', detail: `etag ${etag}` };
  } catch (e) {
    return { ...row, status: 'error', detail: e.message };
  }
});

writeFileSync(args.out, ['key,size,sha256,md5,mime,status,detail',
  ...results.map((r) => [r.key, r.size, r.sha256, r.md5, r.mime, r.status, r.detail].map(csvEscape).join(','))].join('\n') + '\n');

const q = (s) => `'${String(s).replace(/\\/g, '\\\\').replace(/'/g, "''")}'`;
const ok = results.filter((r) => ['uploaded', 'present', 'planned'].includes(r.status));
writeFileSync(args.sql, ok.length
  ? 'INSERT INTO media_assets (object_key, mime_type, byte_size, sha256, md5) VALUES\n' +
    ok.map((r) => `(${q(r.key)}, ${q(r.mime)}, ${r.size}, UNHEX('${r.sha256}'), UNHEX('${r.md5}'))`).join(',\n') +
    '\nON DUPLICATE KEY UPDATE mime_type = VALUES(mime_type), byte_size = VALUES(byte_size), sha256 = VALUES(sha256), md5 = VALUES(md5);\n'
  : '-- nothing to insert\n');

const count = {};
for (const r of results) count[r.status] = (count[r.status] ?? 0) + 1;
console.error(`done: ${JSON.stringify(count)}; manifest ${args.out}; sql ${args.sql}`);
process.exit(results.some((r) => r.status === 'error' || r.status === 'mismatch') ? 1 : 0);

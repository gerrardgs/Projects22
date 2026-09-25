// Runs media-copy against a local fake S3 endpoint: honest server (ETag = md5) and a corrupting
// server (ETag differs) to prove verification catches silent corruption.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseCsv } from '../lib/http.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const dir = mkdtempSync(join(tmpdir(), 'lentera-media-'));
const src = join(dir, 'src');
mkdirSync(join(src, 'c/newscenter/news/2609'), { recursive: true });
mkdirSync(join(src, 'upload'), { recursive: true });
writeFileSync(join(src, 'c/newscenter/news/2609/a=.jpg'), 'jpeg-bytes-1');
writeFileSync(join(src, 'upload/WhatsApp Image 1.jpg'), 'jpeg-bytes-2');
writeFileSync(join(src, '.DS_Store'), 'ignored');

let honest, corrupt, seenAuth = 0;
const stored = new Map(); // honest server's bucket
const corruptStore = new Map();
const md5 = (b) => createHash('md5').update(b).digest('hex');
const listen = (h) => new Promise((ok) => { const s = createServer(h).listen(0, '127.0.0.1', () => ok(s)); });
const origin = (s) => `http://127.0.0.1:${s.address().port}`;
const env = { ...process.env, R2_ACCESS_KEY_ID: 'AKIDEXAMPLE', R2_SECRET_ACCESS_KEY: 'secret' };
const run = (args) => new Promise((ok) => execFile(process.execPath, [join(ROOT, 'media-copy/copy.mjs'), ...args], { env },
  (err, _o, stderr) => ok({ code: err?.code ?? 0, stderr })));

before(async () => {
  const handler = (lie, store) => (req, res) => {
    if (/^AWS4-HMAC-SHA256 Credential=AKIDEXAMPLE\//.test(req.headers.authorization ?? '')) seenAuth++;
    else return res.writeHead(403).end('no auth');
    const key = decodeURIComponent(req.url);
    if (req.method === 'HEAD') {
      const b = store.get(key);
      return b ? res.writeHead(200, { etag: `"${md5(b)}"` }).end() : res.writeHead(404).end();
    }
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      const b = Buffer.concat(chunks);
      if (!lie) store.set(key, b);
      res.writeHead(200, { etag: `"${lie ? 'deadbeef' : md5(b)}"` }).end();
    });
  };
  honest = await listen(handler(false, stored));
  corrupt = await listen(handler(true, corruptStore));
});
after(() => { honest.close(); corrupt.close(); });

test('uploads with identical keys, verifies ETag, writes manifest and SQL', async () => {
  const out = join(dir, 'm1.csv'), sql = join(dir, 'm1.sql');
  const r = await run(['--src', src, '--endpoint', origin(honest), '--bucket', 'lentera-media', '--out', out, '--sql', sql]);
  assert.equal(r.code, 0, r.stderr);
  const rows = parseCsv(readFileSync(out, 'utf8'));
  assert.deepEqual(rows.map((x) => x.key).sort(), ['c/newscenter/news/2609/a=.jpg', 'upload/WhatsApp Image 1.jpg']);
  assert.ok(rows.every((x) => x.status === 'uploaded'));
  assert.ok(stored.has('/lentera-media/upload/WhatsApp Image 1.jpg'));
  assert.match(readFileSync(sql, 'utf8'), /INSERT INTO media_assets/);
  assert.ok(seenAuth >= 4);
});

test('second run skips objects already present (resumable)', async () => {
  const out = join(dir, 'm2.csv');
  const r = await run(['--src', src, '--endpoint', origin(honest), '--bucket', 'lentera-media', '--out', out, '--sql', join(dir, 'm2.sql')]);
  assert.equal(r.code, 0, r.stderr);
  assert.ok(parseCsv(readFileSync(out, 'utf8')).every((x) => x.status === 'present'));
});

test('ETag mismatch fails the run', async () => {
  const out = join(dir, 'm3.csv');
  const r = await run(['--src', src, '--endpoint', origin(corrupt), '--bucket', 'lentera-media', '--out', out, '--sql', join(dir, 'm3.sql')]);
  assert.equal(r.code, 1);
  assert.ok(parseCsv(readFileSync(out, 'utf8')).every((x) => x.status === 'mismatch'));
});

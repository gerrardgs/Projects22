// Spins up two local servers: a fake legacy site with the non-standard sitemap layout, and a fake
// new system that routes through url-contract. Then runs crawl.mjs and check.mjs as real processes.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { execFile } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { resolve as resolveUrl } from '../lib/url-contract.mjs';
import { parseCsv } from '../lib/http.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const dir = mkdtempSync(join(tmpdir(), 'lentera-tools-'));
const ARTICLES = { 1: '/post/item/1/Satu', 2: '/post/item/2/Dua' };
let legacy, next, broken, legacyOrigin, nextOrigin, brokenOrigin;

const listen = (handler) => new Promise((ok) => {
  const s = createServer(handler).listen(0, '127.0.0.1', () => ok(s));
});
const run = (script, args) => new Promise((ok) => {
  execFile(process.execPath, [join(ROOT, script), ...args], (err, stdout, stderr) => ok({ code: err?.code ?? 0, stderr }));
});

before(async () => {
  legacy = await listen((req, res) => {
    const o = legacyOrigin;
    const url = (p) => `<url><loc>${o}${p}</loc></url>`;
    if (req.url === '/sitemap.xml') {
      res.end(`<urlset>${url('/')}${url('/category/29/Headline')}${url('/sitemap-post-1.xml')}${url('/sitemap-post-2.xml')}</urlset>`);
    } else if (req.url === '/sitemap-post-1.xml') {
      res.end(`<urlset>${url('/')}${url('/category/29/Headline')}${url(ARTICLES[1])}</urlset>`);
    } else if (req.url === '/sitemap-post-2.xml') {
      res.end(`<urlset>${url('/')}${url(ARTICLES[2])}</urlset>`);
    } else res.end('ok');
  });
  legacyOrigin = `http://127.0.0.1:${legacy.address().port}`;

  const lookup = {
    article: (id) => (ARTICLES[id] ? { canonicalPath: ARTICLES[id] } : null),
    category: (id) => (id === 29 ? { canonicalPath: '/category/29/Headline' } : null),
    page: () => null,
    reel: () => null,
    legacyUrl: () => null,
  };
  next = await listen((req, res) => {
    const r = resolveUrl(new URL(req.url, 'http://x').pathname, lookup);
    res.writeHead(r.status, r.location ? { location: r.location } : {}).end();
  });
  nextOrigin = `http://127.0.0.1:${next.address().port}`;

  // Regression double: article 2 lost, category answers a redirect chain.
  broken = await listen((req, res) => {
    if (req.url === ARTICLES[2]) return res.writeHead(404).end();
    if (req.url === '/category/29/Headline') return res.writeHead(301, { location: '/c/29' }).end();
    if (req.url === '/c/29') return res.writeHead(301, { location: '/kategori/29' }).end();
    res.end();
  });
  brokenOrigin = `http://127.0.0.1:${broken.address().port}`;
});

after(() => { legacy.close(); next.close(); broken.close(); });

test('crawler walks urlset-with-child-sitemaps and deduplicates', async () => {
  const out = join(dir, 'baseline.csv');
  const r = await run('url-baseline/crawl.mjs', ['--sitemap', `${legacyOrigin}/sitemap.xml`, '--out', out, '--delay-ms', '0']);
  assert.equal(r.code, 0, r.stderr);
  const rows = parseCsv(readFileSync(out, 'utf8'));
  assert.deepEqual(rows.map((x) => x.path).sort(), ['/', '/category/29/Headline', ARTICLES[1], ARTICLES[2]].sort());
  assert.ok(rows.every((x) => x.status === '200'));
  assert.equal(rows.find((x) => x.path === ARTICLES[1]).legacy_id, '1');
});

test('parity passes against a system that honours the URL contract', async () => {
  const baseline = join(dir, 'baseline-ok.csv');
  writeFileSync(baseline, 'url,host,path,kind,legacy_id,status,location,error\n' +
    ['/', '/category/29/Headline', ARTICLES[1], ARTICLES[2], '/post/item/1/slug-lama']
      .map((p) => `x,h,${p},k,,200,,`).join('\n') + '\n');
  const r = await run('url-parity/check.mjs', ['--baseline', baseline, '--target', nextOrigin, '--out', join(dir, 'ok.csv')]);
  assert.equal(r.code, 0, r.stderr);
  assert.match(r.stderr, /passed 5, failed 0/);
});

test('parity fails on 404 and on redirect chains', async () => {
  const baseline = join(dir, 'baseline-bad.csv');
  writeFileSync(baseline, 'url,host,path,kind,legacy_id,status,location,error\n' +
    ['/', '/category/29/Headline', ARTICLES[2]].map((p) => `x,h,${p},k,,200,,`).join('\n') + '\n');
  const report = join(dir, 'bad.csv');
  const r = await run('url-parity/check.mjs', ['--baseline', baseline, '--target', brokenOrigin, '--out', report]);
  assert.equal(r.code, 1);
  const rows = parseCsv(readFileSync(report, 'utf8'));
  assert.equal(rows.find((x) => x.path === ARTICLES[2]).verdict, 'FAIL');
  assert.match(rows.find((x) => x.path === '/category/29/Headline').detail, /chain/);
  assert.equal(rows.find((x) => x.path === '/').verdict, 'PASS');
});

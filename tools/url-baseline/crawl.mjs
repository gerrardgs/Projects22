#!/usr/bin/env node
// Gate 1 baseline: collect every URL from the public sitemap tree, record its current status.
// Usage:
//   node url-baseline/crawl.mjs --sitemap https://lenteratoday.com/sitemap.xml \
//        --out baseline.csv [--concurrency 2] [--delay-ms 500] [--limit 0] [--no-probe]
// Merge the GSC "Pages" export afterwards (URLs indexed but absent from the sitemap).

import { writeFileSync } from 'node:fs';
import { collectUrls } from '../lib/sitemap.mjs';
import { parseLegacyPath } from '../lib/url-contract.mjs';
import { csvEscape, fetchText, mapLimit, parseArgs, probe } from '../lib/http.mjs';

const args = parseArgs(process.argv.slice(2), {
  sitemap: '',
  out: 'baseline.csv',
  concurrency: '2',
  'delay-ms': '500',
  limit: '0',
  'no-probe': 'false',
});
if (!args.sitemap) {
  console.error('missing --sitemap <url>');
  process.exit(2);
}

const started = Date.now();
const { pages, sitemaps } = await collectUrls(args.sitemap, {
  fetchText,
  onSitemap: (_, n) => n % 50 === 0 && console.error(`sitemaps read: ${n}`),
});
const limit = Number(args.limit);
const urls = limit > 0 ? pages.slice(0, limit) : pages;
console.error(`sitemaps: ${sitemaps.length}, unique page URLs: ${pages.length}, probing: ${args['no-probe'] === 'true' ? 0 : urls.length}`);

const results = args['no-probe'] === 'true'
  ? urls.map(() => ({ status: '', location: '' }))
  : await mapLimit(urls, { concurrency: Number(args.concurrency), delayMs: Number(args['delay-ms']) }, (u) => probe(u));

const lines = ['url,host,path,kind,legacy_id,status,location,error'];
urls.forEach((u, i) => {
  const { host, pathname } = new URL(u);
  const p = parseLegacyPath(pathname);
  const r = results[i];
  lines.push([u, host, pathname, p.kind, p.id ?? '', r.status, r.location, r.error ?? ''].map(csvEscape).join(','));
});
writeFileSync(args.out, lines.join('\n') + '\n');

const byStatus = {};
for (const r of results) byStatus[r.status] = (byStatus[r.status] ?? 0) + 1;
console.error(`written ${urls.length} rows to ${args.out} in ${((Date.now() - started) / 1000).toFixed(1)}s`, byStatus);

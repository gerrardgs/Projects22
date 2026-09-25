#!/usr/bin/env node
// End-to-end Gate 1 + Gate 3 rehearsal against the built app, using the same tools that will run
// against production (tools/url-baseline, tools/url-parity). Requires `npm run build` first.
//   1. start `next start` on a free port
//   2. crawl the app's own sitemap into a baseline (every URL must answer 200)
//   3. derive legacy variants (wrong slug, no slug, trailing slash, lowercase) that must 301 once
//   4. run the parity checker over canonical + variant URLs; exit 1 on any failure

import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const APP = join(dirname(fileURLToPath(import.meta.url)), '..');
const TOOLS = join(APP, '..', '..', 'tools');
const PORT = Number(process.env.E2E_PORT ?? 3199);
const ORIGIN = `http://localhost:${PORT}`;
const dir = mkdtempSync(join(tmpdir(), 'lentera-e2e-'));

const server = spawn(process.execPath, [join(APP, 'node_modules/next/dist/bin/next'), 'start', '-p', String(PORT)], {
  cwd: APP, stdio: 'ignore', env: { ...process.env, DATABASE_URL: process.env.DATABASE_URL ?? '', APP_SECRET: 'e2e-secret-not-for-production' },
});
const stop = () => server.kill('SIGTERM');
process.on('exit', stop);

async function waitUp() {
  for (let i = 0; i < 60; i++) {
    try { if ((await fetch(ORIGIN)).ok) return; } catch {}
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error('server did not start');
}

function run(script, args) {
  const r = spawnSync(process.execPath, [join(TOOLS, script), ...args], { encoding: 'utf8' });
  return { code: r.status ?? 1, out: `${r.stdout}${r.stderr}` };
}

const csvRow = (path) => `${ORIGIN}${path},localhost,${path},x,,200,,`;

try {
  await waitUp();
  const baseline = join(dir, 'baseline.csv');
  const crawl = run('url-baseline/crawl.mjs', ['--sitemap', `${ORIGIN}/sitemap.xml`, '--out', baseline, '--delay-ms', '0', '--concurrency', '4']);
  const rows = readFileSync(baseline, 'utf8').trim().split('\n').slice(1).map((l) => l.split(','));
  const statuses = rows.map((r) => r[5]);
  const non200 = rows.filter((r) => r[5] !== '200');
  console.log(`[gate1] ${rows.length} URLs crawled from sitemap, non-200: ${non200.length}`);
  if (crawl.code || non200.length || rows.length < 10) throw new Error(`baseline failed\n${crawl.out}\n${non200.join('\n')}`);

  // Legacy variants that real users and Google still hold.
  const articles = rows.map((r) => r[2]).filter((p) => p.startsWith('/post/item/'));
  const variants = articles.slice(0, 15).flatMap((p) => {
    const id = p.split('/')[3];
    return [`/post/item/${id}/slug-lama-salah`, `/post/item/${id}`, `${p}/`, p.toLowerCase()].filter((v) => v !== p);
  });
  variants.push('/category/29/headline', '/post/', '/berita/rekayasa-lalu-lintas.html');

  const parityCsv = join(dir, 'parity-baseline.csv');
  writeFileSync(parityCsv, 'url,host,path,kind,legacy_id,status,location,error\n' +
    [...rows.map((r) => r[2]), ...variants].map(csvRow).join('\n') + '\n');
  const report = join(dir, 'parity-report.csv');
  const parity = run('url-parity/check.mjs', ['--baseline', parityCsv, '--target', ORIGIN, '--out', report, '--concurrency', '4']);
  console.log(`[gate3] ${parity.out.trim()}`);

  // Status must be exactly 301 (Next.js helpers would emit 308).
  const r = await fetch(`${ORIGIN}/post/item/${articles[0].split('/')[3]}`, { redirect: 'manual' });
  console.log(`[br-01] redirect status for missing slug: ${r.status}`);
  if (r.status !== 301) throw new Error('redirect is not 301');
  if (parity.code) throw new Error(`parity failed, see ${report}`);
  console.log(`[ok] ${statuses.length} canonical + ${variants.length} legacy variants pass`);
} catch (e) {
  console.error(`[fail] ${e.message}`);
  process.exitCode = 1;
} finally {
  stop();
}

#!/usr/bin/env node
// Gate 3 URL parity: replay every baseline URL that answered 200 against the new system.
// Pass = 200 on the same path, or exactly one 301 to a path that itself answers 200.
// Usage:
//   node url-parity/check.mjs --baseline baseline.csv --target https://staging.example.com \
//        [--host lenteratoday.com] [--out parity-report.csv] [--concurrency 4] [--delay-ms 0]
// Exit code 1 when any URL fails (BR-01: zero tolerance).

import { readFileSync, writeFileSync } from 'node:fs';
import { csvEscape, mapLimit, parseArgs, parseCsv, probe } from '../lib/http.mjs';

const args = parseArgs(process.argv.slice(2), {
  baseline: '',
  target: '',
  out: 'parity-report.csv',
  concurrency: '4',
  'delay-ms': '0',
  host: '',
});
if (!args.baseline || !args.target) {
  console.error('missing --baseline <csv> or --target <origin>');
  process.exit(2);
}

const target = new URL(args.target);
// One run per domain: --host lenteratoday.com selects that tenant's rows from a multi-domain baseline.
const rows = parseCsv(readFileSync(args.baseline, 'utf8'))
  .filter((r) => r.status === '200' && (!args.host || r.host === args.host));

async function checkOne(origin, path) {
  const first = await probe(new URL(path, origin));
  if (first.status === 200) return { verdict: 'PASS', detail: '200' };
  if (first.status !== 301) return { verdict: 'FAIL', detail: `status ${first.status}${first.error ? ` ${first.error}` : ''}` };
  const loc = new URL(first.location, origin);
  if (loc.origin !== new URL(origin).origin) return { verdict: 'FAIL', detail: `301 off-origin ${loc}` };
  const second = await probe(loc);
  if (second.status === 200) return { verdict: 'PASS', detail: `301 -> ${loc.pathname}` };
  return { verdict: 'FAIL', detail: `301 -> ${loc.pathname} -> ${second.status} (chain or broken target)` };
}

const results = await mapLimit(rows, { concurrency: Number(args.concurrency), delayMs: Number(args['delay-ms']) },
  (r) => checkOne(target, r.path));

const lines = ['path,baseline_status,verdict,detail'];
rows.forEach((r, i) => lines.push([r.path, r.status, results[i].verdict, results[i].detail].map(csvEscape).join(',')));
writeFileSync(args.out, lines.join('\n') + '\n');

const failed = results.filter((r) => r.verdict === 'FAIL').length;
console.error(`checked ${rows.length}, passed ${rows.length - failed}, failed ${failed}; report: ${args.out}`);
process.exit(failed ? 1 : 0);

#!/usr/bin/env node
// End-to-end News Center test against the built app (npm run build first). Exercises the real
// HTTP API the admin UI uses: login + TOTP enrollment, role and CSRF enforcement, idempotency,
// draft -> publish on several domains, public visibility per Host, view beacon, banner clicks,
// local media upload, legacy /upload redirect, one-hop redirect rules, and cache invalidation
// (run with REDIS_URL set to cover Redis). Exit code 1 on the first failed check.

import { spawn } from 'node:child_process';
import { request } from 'node:http';
import { createHash, createHmac } from 'node:crypto';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const APP = join(dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.E2E_PORT ?? 3197);
const ORIGIN = `http://localhost:${PORT}`;
const PASSWORD = process.env.SEED_PASSWORD ?? 'lentera-dev-2026';
const server = spawn(process.execPath, [join(APP, 'node_modules/next/dist/bin/next'), 'start', '-p', String(PORT)], {
  cwd: APP, stdio: ['ignore', 'ignore', 'inherit'],
  env: { ...process.env, APP_SECRET: 'e2e-secret-not-for-production', MEDIA_LOCAL_DIR: mkdtempSync(join(tmpdir(), 'lentera-media-')) },
});
process.on('exit', () => server.kill('SIGTERM'));

// --- TOTP (RFC 6238) for the test client ---
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const b32 = (s) => { let bits = 0, v = 0; const out = []; for (const c of s) { v = (v << 5) | B32.indexOf(c); bits += 5; if (bits >= 8) { out.push((v >>> (bits - 8)) & 255); bits -= 8; } } return Buffer.from(out); };
const totp = (secret) => {
  const msg = Buffer.alloc(8); msg.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000)));
  const h = createHmac('sha1', b32(secret)).update(msg).digest(); const o = h[h.length - 1] & 15;
  return String((((h[o] & 127) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3]) % 1e6).padStart(6, '0');
};

// --- tiny cookie-aware client ---
// node:http, not fetch: fetch silently drops a custom Host header (forbidden header in the Fetch
// spec), which would make every multi-tenant check hit the same tenant.
function send(method, path, headers, body) {
  return new Promise((resolve, reject) => {
    const req = request({ host: '127.0.0.1', port: PORT, method, path, headers }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => {
        const h = res.headers;
        resolve({
          status: res.statusCode, buffer: Buffer.concat(chunks),
          headers: { get: (k) => { const v = h[k.toLowerCase()]; return Array.isArray(v) ? v.join(', ') : v ?? null; }, getSetCookie: () => h['set-cookie'] ?? [] },
        });
      });
    });
    req.on('error', reject);
    if (body !== undefined) req.write(body);
    req.end();
  });
}

function client(host = `localhost:${PORT}`) {
  let cookie = '';
  let csrf = '';
  const call = async (path, { method = 'GET', body, headers = {}, raw = false, noCsrf = false } = {}) => {
    const h = { host, ...headers };
    if (cookie) h.cookie = cookie;
    if (csrf && !noCsrf && method !== 'GET') h['x-csrf-token'] = csrf;
    let payload;
    if (body !== undefined) {
      payload = body instanceof Uint8Array ? Buffer.from(body) : Buffer.from(JSON.stringify(body));
      if (!(body instanceof Uint8Array)) h['content-type'] = 'application/json';
      h['content-length'] = String(payload.length);
    }
    const res = await send(method, path, h, payload);
    for (const c of res.headers.getSetCookie()) if (c.startsWith('lentera_admin=')) cookie = /^lentera_admin=;/.test(c) ? '' : c.split(';')[0];
    if (raw) return res;
    const text = res.buffer.toString('utf8');
    let json = null; try { json = text ? JSON.parse(text) : null; } catch { /* html */ }
    return { status: res.status, json, text, headers: res.headers };
  };
  return { call, setCsrf: (t) => { csrf = t; }, get cookie() { return cookie; } };
}

let passed = 0;
const check = async (name, fn) => {
  try { await fn(); passed++; console.log(`  ok  ${name}`); } catch (e) { console.error(`  FAIL ${name}\n       ${e.message}`); process.exitCode = 1; throw e; }
};

async function login(email, { enroll = true } = {}) {
  const c = client();
  const r = await c.call('/api/v1/auth/login', { method: 'POST', body: { email, password: PASSWORD } });
  assert.equal(r.status, 200, JSON.stringify(r.json));
  c.setCsrf(r.json.csrfToken);
  if (r.json.next === 'enroll' && enroll) {
    const s = await c.call('/api/v1/auth/2fa/setup', { method: 'POST' });
    assert.equal(s.status, 200, JSON.stringify(s.json));
    const v = await c.call('/api/v1/auth/2fa/verify', { method: 'POST', body: { code: totp(s.json.secret) } });
    assert.equal(v.status, 200, JSON.stringify(v.json));
    c.setCsrf(v.json.csrfToken);
    c.secret = s.json.secret;
  }
  return { c, first: r.json };
}

try {
  for (let i = 0; i < 80; i++) { try { if ((await fetch(`${ORIGIN}/api/v1/health`)).ok) break; } catch { /* starting */ } await new Promise((r) => setTimeout(r, 250)); }
  const health = await (await fetch(`${ORIGIN}/api/v1/health`)).json();
  console.log(`[e2e-admin] db=${health.db} cache=${health.cache} storage=${health.storage}`);

  await check('unauthenticated API call answers 401 problem+json', async () => {
    const r = await client().call('/api/v1/articles');
    assert.equal(r.status, 401);
    assert.match(r.headers.get('content-type'), /problem\+json/);
  });
  await check('wrong password answers 401 without revealing which part was wrong', async () => {
    const r = await client().call('/api/v1/auth/login', { method: 'POST', body: { email: 'redaksi@contoh.invalid', password: 'salah-sekali-password' } });
    assert.equal(r.status, 401);
    const u = await client().call('/api/v1/auth/login', { method: 'POST', body: { email: 'tidak-ada@contoh.invalid', password: 'salah-sekali-password' } });
    assert.equal(u.status, 401);
    assert.equal(r.json.title, u.json.title);
  });
  await check('cross-site Origin is rejected before login', async () => {
    const r = await client().call('/api/v1/auth/login', { method: 'POST', headers: { origin: 'https://evil.example' }, body: { email: 'x@y.z', password: 'aaaaaaaaaaaa' } });
    assert.equal(r.status, 403);
  });

  const { c: red, first } = await login('redaksi@contoh.invalid');
  await check('redaktur must enroll 2FA; API is blocked until verified', async () => {
    assert.equal(first.next, 'enroll');
    const pre = client();
    const r = await pre.call('/api/v1/auth/login', { method: 'POST', body: { email: 'admin@contoh.invalid', password: PASSWORD } });
    pre.setCsrf(r.json.csrfToken);
    const blocked = await pre.call('/api/v1/articles');
    assert.equal(blocked.status, 403);
    assert.match(blocked.json.type, /mfa-required/);
  });
  await check('second login of an enrolled redaktur requires a TOTP code', async () => {
    const c2 = client();
    const r = await c2.call('/api/v1/auth/login', { method: 'POST', body: { email: 'redaksi@contoh.invalid', password: PASSWORD } });
    assert.equal(r.json.next, 'mfa');
    c2.setCsrf(r.json.csrfToken);
    const bad = await c2.call('/api/v1/auth/2fa/verify', { method: 'POST', body: { code: '000000' } });
    assert.equal(bad.status, 401);
    const ok = await c2.call('/api/v1/auth/2fa/verify', { method: 'POST', body: { code: totp(red.secret) } });
    assert.equal(ok.status, 200);
  });
  await check('mutation without CSRF token answers 403', async () => {
    const r = await red.call('/api/v1/articles', { method: 'POST', noCsrf: true, body: { title: 'Tanpa token CSRF', categoryId: 9 } });
    assert.equal(r.status, 403);
    assert.match(r.json.type, /csrf/);
  });

  let draftId;
  await check('create draft; Idempotency-Key replays instead of duplicating', async () => {
    const body = { title: 'E2E Liputan Banjir di Kawasan Pesisir', excerpt: 'Ringkasan uji.', bodyHtml: '<p>Isi uji <img src=x onerror=alert(1)></p>', categoryId: 9, tags: ['Banjir'] };
    const a = await red.call('/api/v1/articles', { method: 'POST', headers: { 'idempotency-key': 'k-1' }, body });
    const b = await red.call('/api/v1/articles', { method: 'POST', headers: { 'idempotency-key': 'k-1' }, body });
    assert.equal(a.status, 201);
    assert.equal(b.status, 201);
    assert.equal(b.headers.get('idempotent-replayed'), 'true');
    assert.equal(a.json.id, b.json.id);
    assert.doesNotMatch(a.json.bodyHtml, /onerror/);
    draftId = a.json.id;
  });
  await check('draft is invisible on the public site', async () => {
    const r = await client().call(`/post/item/${draftId}/E2E-Liputan-Banjir-di-Kawasan-Pesisir`);
    assert.equal(r.status, 404);
  });

  const { c: wart } = await login('kota@contoh.invalid');
  await check('wartawan cannot publish (403) and sees only own articles', async () => {
    const r = await wart.call(`/api/v1/articles/${draftId}/publish`, { method: 'POST', body: { tenants: ['today'] } });
    assert.equal(r.status, 403);
    const list = await wart.call('/api/v1/articles?limit=100');
    assert.ok(list.json.items.every((x) => x.authorId === 2));
  });

  // Warm the cache for regional-1 before publishing, to prove invalidation.
  await client(`regional-1.localhost:${PORT}`).call('/post');

  await check('publish to today + regional-1: 200 on both hosts, 404 on regional-2, canonical to primary', async () => {
    const p = await red.call(`/api/v1/articles/${draftId}/publish`, { method: 'POST', body: { tenants: ['today', 'regional-1'], primary: 'today' } });
    assert.equal(p.status, 200, JSON.stringify(p.json));
    const path = p.json.path;
    const main = await client().call(path);
    const reg1 = await client(`regional-1.localhost:${PORT}`).call(path);
    const reg2 = await client(`regional-2.localhost:${PORT}`).call(path);
    assert.equal(main.status, 200);
    assert.equal(reg1.status, 200);
    assert.equal(reg2.status, 404);
    assert.match(reg1.text, new RegExp(`<link rel="canonical" href="https://lenteratoday.com${path}"`));
    const listing = await client(`regional-1.localhost:${PORT}`).call('/post');
    assert.match(listing.text, /E2E Liputan Banjir/, 'cached listing was not invalidated');
  });
  await check('published slug is frozen (409) and old slug variants 301 once', async () => {
    const r = await red.call(`/api/v1/articles/${draftId}`, { method: 'PATCH', body: { slug: 'Slug-Baru' } });
    assert.equal(r.status, 409);
    const v = await client().call(`/post/item/${draftId}/slug-lain`);
    assert.equal(v.status, 301);
  });
  await check('view beacon increments the read counter', async () => {
    const before = (await red.call(`/api/v1/articles/${draftId}`)).json.views;
    const b = await client().call(`/api/v1/views/${draftId}`, { method: 'POST', headers: { origin: ORIGIN } });
    assert.equal(b.status, 204);
    const after = (await red.call(`/api/v1/articles/${draftId}`)).json.views;
    assert.equal(after, before + 1);
    const foreign = await client().call(`/api/v1/views/${draftId}`, { method: 'POST', headers: { origin: 'https://evil.example' } });
    assert.equal(foreign.status, 403);
  });
  await check('unpublish removes it from every domain', async () => {
    await red.call(`/api/v1/articles/${draftId}/unpublish`, { method: 'POST' });
    const path = `/post/item/${draftId}/E2E-Liputan-Banjir-di-Kawasan-Pesisir`;
    assert.equal((await client().call(path)).status, 404);
    assert.equal((await client(`regional-1.localhost:${PORT}`).call(path)).status, 404);
  });

  const { c: ads } = await login('iklan@contoh.invalid');
  await check('ads role: slot validation (422) and banner click 302 counted', async () => {
    const bad = await ads.call('/api/v1/tenants/today/ad-slots', { method: 'PUT', body: { 'home-top': { width: 728 } } });
    assert.equal(bad.status, 422);
    const before = (await ads.call('/api/v1/tenants/today/banners')).json.find((b) => b.id === 76).clicks;
    const click = await client().call('/main/banner_ref/76');
    assert.equal(click.status, 302);
    assert.equal(click.headers.get('location'), 'https://contoh.invalid/mitra-a');
    const after = (await ads.call('/api/v1/tenants/today/banners')).json.find((b) => b.id === 76).clicks;
    assert.equal(after, before + 1);
    const forbidden = await ads.call('/api/v1/articles');
    assert.equal(forbidden.status, 200); // listing is read-only for every role
    const noPublish = await ads.call(`/api/v1/articles/${draftId}/publish`, { method: 'POST', body: { tenants: ['today'] } });
    assert.equal(noPublish.status, 403);
  });

  await check('ads per domain: each domain has its own spaces, ads and ads.txt; branch ad staff limited to their domain', async () => {
    // Centre and branch show different advertisers in the same placement.
    const home = await client().call('/');
    const branchHome = await client(`regional-1.localhost:${PORT}`).call('/');
    assert.match(home.text, /Contoh banner mitra A/);
    assert.doesNotMatch(home.text, /mitra cabang Regional 1/);
    assert.match(branchHome.text, /mitra cabang Regional 1/);
    assert.doesNotMatch(branchHome.text, /Contoh banner mitra A/);
    // Branch ad staff: own domain yes, centre no (API and page).
    const { c: branchAds } = await login('iklan.regional1@contoh.invalid');
    assert.equal((await branchAds.call('/api/v1/tenants/regional-1/banners')).status, 200);
    assert.equal((await branchAds.call('/api/v1/tenants/today/banners')).status, 403);
    assert.equal((await branchAds.call('/api/v1/tenants/today/ad-slots', { method: 'PUT', body: {} })).status, 403);
    assert.equal((await branchAds.call('/api/v1/banners/76', { method: 'PATCH', body: { isActive: false } })).status, 403);
    // ads.txt is per domain: set on the branch only.
    const put = await branchAds.call('/api/v1/tenants/regional-1/ads-txt', { method: 'PUT', body: { text: 'google.com, pub-1111111111111111, DIRECT, f08c47fec0942fa0' } });
    assert.equal(put.status, 200, JSON.stringify(put.json));
    assert.equal((await branchAds.call('/api/v1/tenants/regional-1/ads-txt', { method: 'PUT', body: { text: '<script>x</script>' } })).status, 422);
    const branchTxt = await client(`regional-1.localhost:${PORT}`).call('/ads.txt');
    assert.equal(branchTxt.status, 200);
    assert.match(branchTxt.text, /pub-1111111111111111/);
    assert.equal((await client(`regional-2.localhost:${PORT}`).call('/ads.txt')).status, 404);
    // AdSense: structured ids only; markup is refused.
    const adsense = await branchAds.call('/api/v1/tenants/regional-1/banners', { method: 'POST', body: { kind: 'adsense', slotCode: 'home-middle', title: 'AdSense cabang', adsenseClient: 'ca-pub-1111111111111111', adsenseSlot: '2222222222' } });
    assert.equal(adsense.status, 201, JSON.stringify(adsense.json));
    const inject = await branchAds.call('/api/v1/tenants/regional-1/banners', { method: 'POST', body: { kind: 'adsense', slotCode: 'home-middle', title: 'x', adsenseClient: '"><script>alert(1)</script>', adsenseSlot: '1' } });
    assert.equal(inject.status, 422);
    const withAdsense = await client(`regional-1.localhost:${PORT}`).call('/');
    assert.match(withAdsense.text, /data-ad-client="ca-pub-1111111111111111"/);
    // A placement switched off for a domain disappears there only.
    const slots = (await branchAds.call('/api/v1/tenants/regional-1/ad-slots')).json;
    delete slots['home-top'];
    assert.equal((await branchAds.call('/api/v1/tenants/regional-1/ad-slots', { method: 'PUT', body: slots })).status, 200);
    assert.doesNotMatch((await client(`regional-1.localhost:${PORT}`).call('/')).text, /mitra cabang Regional 1/);
    assert.match((await client().call('/')).text, /Contoh banner mitra A/);
  });

  await check('media: signed local upload works, tampered signature is refused, file is served', async () => {
    const png = Uint8Array.from(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64'));
    const t = await red.call('/api/v1/media/uploads', { method: 'POST', body: { contentType: 'image/png', size: png.length } });
    assert.equal(t.status, 201, JSON.stringify(t.json));
    const url = new URL(t.json.upload.url);
    const tampered = await client().call(`${url.pathname}${url.search.replace(/sig=[0-9a-f]/, 'sig=0')}`, { method: 'PUT', headers: { 'content-type': 'image/png' }, body: png });
    assert.equal(tampered.status, 403);
    const up = await client().call(`${url.pathname}${url.search}`, { method: 'PUT', headers: { 'content-type': 'image/png' }, body: png });
    assert.equal(up.status, 200);
    const got = await client().call(t.json.publicUrl, { raw: true });
    assert.equal(got.status, 200);
    assert.equal(got.headers.get('content-type'), 'image/png');
    const exe = await red.call('/api/v1/media/uploads', { method: 'POST', body: { contentType: 'text/html', size: 10 } });
    assert.equal(exe.status, 415);
  });
  await check('central media: the same file is reused, not uploaded twice, and is listed in the library', async () => {
    const jpg = Buffer.from('central-asset-e2e');
    const sha256 = createHash('sha256').update(jpg).digest('hex');
    const first = await red.call('/api/v1/media/uploads', { method: 'POST', body: { contentType: 'image/jpeg', size: jpg.length, sha256 } });
    assert.equal(first.status, 201, JSON.stringify(first.json));
    assert.equal(first.json.reused, false);
    const again = await red.call('/api/v1/media/uploads', { method: 'POST', body: { contentType: 'image/jpeg', size: jpg.length, sha256 } });
    assert.equal(again.status, 200);
    assert.equal(again.json.reused, true);
    assert.equal(again.json.key, first.json.key);
    assert.equal(again.json.upload, undefined);
    const bad = await red.call('/api/v1/media/uploads', { method: 'POST', body: { contentType: 'image/jpeg', size: jpg.length, sha256: 'xyz' } });
    assert.equal(bad.status, 400);
    const lib = await red.call('/api/v1/media?type=image');
    assert.equal(lib.status, 200);
    assert.ok(lib.json.items.some((m) => m.objectKey === first.json.key));
    assert.equal((await client().call('/api/v1/media?type=image')).status, 401);
  });
  await check('legacy /upload/* answers one 301 to the media host', async () => {
    const r = await client().call('/upload/logo-lenteratoday.png');
    assert.equal(r.status, 301);
    assert.match(r.headers.get('location'), /\/media\/upload\/logo-lenteratoday\.png$/);
  });

  const { c: adm } = await login('admin@contoh.invalid');
  await check('admin: redirect chain refused (409); new redirect answers 301 publicly', async () => {
    const ok = await adm.call('/api/v1/redirects', { method: 'POST', body: { tenant: 'today', legacyPath: '/arsip/e2e.html', targetPath: '/post/item/238101/Pemkot-Uji-Coba-Rekayasa-Lalu-Lintas-Satu-Arah-di-Koridor-Pusat-Kota' } });
    assert.equal(ok.status, 201, JSON.stringify(ok.json));
    const chain = await adm.call('/api/v1/redirects', { method: 'POST', body: { tenant: 'today', legacyPath: '/arsip/lain.html', targetPath: '/arsip/e2e.html' } });
    assert.equal(chain.status, 409);
    const pub = await client().call('/arsip/e2e.html');
    assert.equal(pub.status, 301);
  });
  await check('admin pages render for admin, redirect anonymous users to login', async () => {
    const anon = await client().call('/admin/articles');
    assert.ok([307, 303].includes(anon.status), `status ${anon.status}`);
    assert.match(anon.headers.get('location'), /\/admin\/login/);
    const page = await adm.call('/admin/articles');
    assert.equal(page.status, 200);
    assert.match(page.text, /Artikel/);
  });
  await check('logout ends the session', async () => {
    const r = await adm.call('/api/v1/auth/logout', { method: 'POST' });
    assert.equal(r.status, 204);
    assert.equal((await adm.call('/api/v1/auth/me')).status, 401);
  });

  console.log(`[e2e-admin] ${passed} checks passed`);
} catch {
  process.exitCode = 1;
} finally {
  server.kill('SIGTERM');
}

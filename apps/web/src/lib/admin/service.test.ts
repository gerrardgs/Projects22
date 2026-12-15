import { beforeAll, describe, expect, it } from 'vitest';
import { addRedirect, assertAdAccess, createDraft, publish, saveAdSlots, saveAdsTxt, saveBanner, setTenants, unpublish, updateDraft, validateAdSlots } from './service';
import { ApiError } from '../api';
import { repo } from '../repo';
import type { User } from '../types';

let redaktur: User, wartawan: User, other: User;

beforeAll(async () => {
  const s = repo();
  redaktur = (await s.userByEmail('redaksi@contoh.invalid'))!;
  wartawan = (await s.userByEmail('kota@contoh.invalid'))!;
  other = (await s.userByEmail('ekonomi@contoh.invalid'))!;
});

const rejects = async (p: Promise<unknown>, status: number, type?: string) => {
  const e = await p.then(() => null, (x) => x);
  expect(e).toBeInstanceOf(ApiError);
  expect((e as ApiError).status).toBe(status);
  if (type) expect((e as ApiError).type).toBe(type);
};

describe('article lifecycle (BR-02, BR-04)', () => {
  it('draft -> review -> publish on several domains -> visible only there', async () => {
    const d = await createDraft(wartawan, { title: 'Uji Coba Siklus Hidup Artikel', excerpt: 'x', bodyHtml: '<p>Isi <script>alert(1)</script></p>', categoryId: 9, tags: ['Uji', 'Uji'] });
    expect(d.status).toBe('draft');
    expect(d.slug).toBe('Uji-Coba-Siklus-Hidup-Artikel');
    expect(d.bodyHtml).not.toContain('script');
    expect(d.tagIds).toHaveLength(1);

    const renamed = await updateDraft(wartawan, d.id, { title: 'Uji Coba Siklus Hidup Artikel Baru' });
    expect(renamed.slug).toBe('Uji-Coba-Siklus-Hidup-Artikel-Baru'); // slug follows title before publish

    await updateDraft(wartawan, d.id, { status: 'review' });
    await rejects(publish(wartawan, d.id, { tenants: ['today'] }), 403);

    const p = await publish(redaktur, d.id, { tenants: ['today', 'regional-3'], primary: 'today' });
    expect(p.status).toBe('published');
    expect(p.firstPublishedAt).not.toBeNull();
    expect(await repo().article(1, d.id)).not.toBeNull();
    expect(await repo().article(4, d.id)).not.toBeNull(); // regional-3 = tenant id 4
    expect(await repo().article(5, d.id)).toBeNull();

    // Slug and primary domain are frozen once published.
    const kept = await updateDraft(redaktur, d.id, { title: 'Judul Diubah Setelah Terbit' });
    expect(kept.slug).toBe('Uji-Coba-Siklus-Hidup-Artikel-Baru');
    await rejects(updateDraft(redaktur, d.id, { slug: 'Slug-Lain' }), 409, 'slug-frozen');
    await rejects(publish(redaktur, d.id, { tenants: ['regional-3'], primary: 'regional-3' }), 409, 'primary-frozen');

    // Replaces the old "sync" button; primary cannot be detached.
    await setTenants(redaktur, d.id, { tenants: ['today', 'regional-5'] });
    expect(await repo().article(4, d.id)).toBeNull();
    expect(await repo().article(6, d.id)).not.toBeNull();
    await rejects(setTenants(redaktur, d.id, { tenants: ['regional-5'] }), 409, 'primary-required');

    await unpublish(redaktur, d.id);
    expect(await repo().article(1, d.id)).toBeNull();
  });

  it('keeps wartawan inside their own drafts', async () => {
    const d = await createDraft(wartawan, { title: 'Draf Milik Tim Kota', categoryId: 9 });
    await rejects(updateDraft(other, d.id, { title: 'Diambil alih orang lain' }), 404);
    await publish(redaktur, d.id, { tenants: ['today'] }).catch(() => undefined); // empty body is rejected
    await updateDraft(wartawan, d.id, { bodyHtml: '<p>isi</p>' });
    await publish(redaktur, d.id, { tenants: ['today'] });
    await rejects(updateDraft(wartawan, d.id, { title: 'Ubah setelah terbit oleh wartawan' }), 403);
  });

  it('validates input', async () => {
    await rejects(createDraft(wartawan, { title: 'abc', categoryId: 9 }), 422);
    await rejects(createDraft(wartawan, { title: 'Judul yang cukup panjang', categoryId: 99999 }), 422);
    await rejects(publish(redaktur, 238101, { tenants: [] }), 422);
    await rejects(publish(redaktur, 238101, { tenants: ['tidak-ada'] }), 422);
  });

  it('requires a video before a reel can be published', async () => {
    const d = await createDraft(redaktur, { title: 'Reels Tanpa Video', categoryId: 22, kind: 'reel' });
    await rejects(publish(redaktur, d.id, { tenants: ['today'] }), 422);
  });
});

describe('ads', () => {
  it('rejects slots without a fixed size (anti-CLS) and unknown placements', () => {
    expect(() => validateAdSlots({ 'home-top': { width: 728 } })).toThrow();
    expect(() => validateAdSlots([])).toThrow();
    expect(() => validateAdSlots({ sidebar: { width: 300, height: 250 } })).toThrow();
    expect(validateAdSlots({ 'home-middle': { width: 300, height: 250 } })).toEqual({ 'home-middle': { width: 300, height: 250 } });
  });
  it('only books ads into placements switched on for that domain, with safe creatives', async () => {
    await saveAdSlots(2, { 'home-top': { width: 728, height: 90 } });
    await rejects(saveBanner(2, { slotCode: 'article-sidebar', title: 'Posisi mati di domain ini' }), 422);
    await rejects(saveBanner(2, { slotCode: 'home-top', title: 'Skema buruk', targetUrl: 'javascript:alert(1)' }), 422);
    await rejects(saveBanner(2, { kind: 'adsense', slotCode: 'home-top', title: 'Kode HTML', adsenseClient: '<script>', adsenseSlot: '1' }), 422);
    await rejects(saveBanner(2, { kind: 'adsense', slotCode: 'home-top', title: 'Campur', adsenseClient: 'ca-pub-1234567890123456', adsenseSlot: '1234567890', targetUrl: 'https://contoh.invalid/' }), 422);
    const b = await saveBanner(2, { slotCode: 'home-top', title: 'Mitra Regional', targetUrl: 'https://contoh.invalid/' });
    const g = await saveBanner(2, { kind: 'adsense', slotCode: 'home-top', title: 'AdSense cabang', adsenseClient: 'ca-pub-1234567890123456', adsenseSlot: '1234567890' });
    expect(g.kind).toBe('adsense');
    expect((await repo().activeBanners(2, new Date().toISOString())).map((x) => x.id)).toEqual(expect.arrayContaining([b.id, g.id]));
    await rejects(saveBanner(3, { title: 'Salah domain' }, b.id), 404);
  });
  it('keeps ads of different domains apart, and scopes ad staff to their own domain', async () => {
    expect((await repo().activeBanners(1, new Date().toISOString())).some((x) => x.tenantId !== 1)).toBe(false);
    const scoped = { ...redaktur, role: 'iklan' as const, tenantId: 2 };
    expect(() => assertAdAccess(scoped, 2)).not.toThrow();
    expect(() => assertAdAccess(scoped, 1)).toThrow();
    expect(() => assertAdAccess({ ...scoped, tenantId: null }, 1)).not.toThrow();
  });
  it('stores a valid ads.txt per domain and rejects markup', async () => {
    expect(await saveAdsTxt(3, 'google.com, pub-7789735954443412, DIRECT, f08c47fec0942fa0\n# komentar\ncontact=iklan@contoh.invalid')).toMatch(/^google\.com/);
    expect(await repo().adsTxt(3)).toContain('pub-7789735954443412');
    expect(await repo().adsTxt(4)).toBeNull();
    await rejects(saveAdsTxt(3, '<script>alert(1)</script>'), 422);
    expect(await saveAdsTxt(3, '  ')).toBeNull();
  });
});

describe('redirects (BR-01: one hop)', () => {
  it('rejects loops and chains in both directions', async () => {
    await addRedirect({ tenantId: 1, legacyPath: '/lama/a.html', targetPath: '/post/item/238101/x', source: 'manual' });
    await rejects(addRedirect({ tenantId: 1, legacyPath: '/b', targetPath: '/b', source: 'manual' }), 409, 'redirect-loop');
    await rejects(addRedirect({ tenantId: 1, legacyPath: '/c', targetPath: '/lama/a.html', source: 'manual' }), 409, 'redirect-chain');
    await rejects(addRedirect({ tenantId: 1, legacyPath: '/post/item/238101/x', targetPath: '/d', source: 'manual' }), 409, 'redirect-chain');
    await rejects(addRedirect({ tenantId: 1, legacyPath: '//evil.example/x', targetPath: '/d', source: 'manual' }), 422);
    expect(await repo().legacyUrl(1, '/lama/a.html')).toBe('/post/item/238101/x');
  });
});

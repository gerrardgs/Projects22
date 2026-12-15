import { describe, expect, it } from 'vitest';
import { createMemoryStore } from './memory';
import { buildArticles, legacySlug } from '../seed/build';
import { cleanArticleHtml } from '../sanitize';
import { timeAgo } from '../format';

const repo = createMemoryStore();

describe('seed', () => {
  it('produces legacy-style slugs', () => {
    expect(legacySlug('Film Bajakan: Katalisator atau Penghalang Ekonomi Kreatif')).toBe('Film-Bajakan-Katalisator-atau-Penghalang-Ekonomi-Kreatif');
    expect(legacySlug('Tajuk: Transparansi, Bukan Pilihan')).toBe('Tajuk-Transparansi-Bukan-Pilihan');
  });
  it('is deterministic and has unique ids and slugs', () => {
    const a = buildArticles();
    expect(buildArticles()).toEqual(a);
    expect(new Set(a.map((x) => x.id)).size).toBe(a.length);
    // Published articles list their primary domain first; drafts are not displayed anywhere yet.
    expect(a.filter((x) => x.status === 'published').every((x) => x.tenantIds[0] === x.primaryTenantId)).toBe(true);
    expect(a.filter((x) => x.status === 'draft').every((x) => x.tenantIds.length === 0)).toBe(true);
  });
});

describe('memory repository', () => {
  it('scopes articles to tenants (BR-04)', async () => {
    const shared = buildArticles().find((a) => a.tenantIds.length === 3)!;
    const todayOnly = buildArticles().find((a) => a.tenantIds.length === 1 && a.tenantIds[0] === 1)!;
    expect(await repo.article(2, shared.id)).not.toBeNull();
    expect(await repo.article(2, todayOnly.id)).toBeNull();
    expect(await repo.article(1, todayOnly.id)).not.toBeNull();
  });
  it('lists newest first with paging and category filter', async () => {
    const page1 = await repo.latest(1, { limit: 5 });
    const page2 = await repo.latest(1, { limit: 5, offset: 5 });
    expect(page1[0].publishedAt >= page1[4].publishedAt).toBe(true);
    expect(page1.some((a) => page2.some((b) => b.id === a.id))).toBe(false);
    const sport = await repo.latest(1, { limit: 50, categoryId: 17 });
    expect(sport.length).toBe(await repo.countLatest(1, 17));
    expect(sport.every((a) => a.categoryId === 17)).toBe(true);
  });
  it('resolves hosts and aliases', async () => {
    expect((await repo.tenantByHost('lenteratoday.com'))?.id).toBe(1);
    expect((await repo.tenantByHost('WWW.lenteratoday.com:443'))?.id).toBe(1);
    expect(await repo.tenantByHost('unknown.example')).toBeNull();
  });
  it('searches with all terms', async () => {
    const hits = await repo.search(1, 'pasar malam', 10);
    expect(hits.length).toBeGreaterThan(0);
    expect(hits.every((a) => `${a.title} ${a.excerpt}`.toLowerCase().includes('pasar'))).toBe(true);
    expect(await repo.search(1, '   ', 10)).toEqual([]);
  });
  it('keys static pages by (tenant, id)', async () => {
    expect((await repo.page(1, 86))?.tenantId).toBe(1);
    expect((await repo.page(3, 86))?.tenantId).toBe(3);
  });
});

describe('sanitizer', () => {
  it('drops scripts and handlers, keeps editorial markup', () => {
    const out = cleanArticleHtml('<p onclick="x()">Halo <strong>dunia</strong></p><script>alert(1)</script><img src="https://cdn.lentera.co/a.jpg" onerror="x()">');
    expect(out).not.toMatch(/script|onclick|onerror/);
    expect(out).toContain('<strong>dunia</strong>');
    expect(out).toContain('src="https://cdn.lentera.co/a.jpg"');
  });
});

describe('timeAgo', () => {
  it('formats relative time in Indonesian', () => {
    const now = Date.UTC(2026, 8, 25, 8, 0);
    expect(timeAgo(new Date(now - 30 * 60_000).toISOString(), now)).toBe('30 menit lalu');
    expect(timeAgo(new Date(now - 3 * 3600_000).toISOString(), now)).toBe('3 jam lalu');
  });
});

describe('central media store', () => {
  it('finds an uploaded file by SHA-256 and lists newest first per type', async () => {
    const r = createMemoryStore();
    const sha = 'a'.repeat(64);
    await r.recordMedia({ objectKey: 'c/newscenter/news/2612/a.jpg', mimeType: 'image/jpeg', byteSize: 10, uploadedBy: 1, sha256: sha });
    await r.recordMedia({ objectKey: 'c/newscenter/reels/2612/b.mp4', mimeType: 'video/mp4', byteSize: 20, uploadedBy: 1, sha256: null });
    await r.recordMedia({ objectKey: 'c/newscenter/news/2612/c.jpg', mimeType: 'image/jpeg', byteSize: 30, uploadedBy: 2, sha256: null });
    expect((await r.mediaBySha256(sha))?.objectKey).toBe('c/newscenter/news/2612/a.jpg');
    expect(await r.mediaBySha256('b'.repeat(64))).toBeNull();
    const images = await r.listMedia({ mimePrefix: 'image/', limit: 24 });
    expect(images.map((m) => m.objectKey)).toEqual(['c/newscenter/news/2612/c.jpg', 'c/newscenter/news/2612/a.jpg']);
    expect((await r.listMedia({ mimePrefix: 'image/', limit: 24, beforeId: images[0].id })).length).toBe(1);
  });
});

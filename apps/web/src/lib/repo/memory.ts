import type {
  AdSlots, Article, ArticleView, Banner, ListOptions, MediaAsset, Page, Redirect, Session, Store, Tag, User,
} from '../types';
import { AUTHORS, CATEGORIES, DEFAULT_AD_SLOTS, SEED_BANNERS, SEED_USERS, TENANT_ALIASES, TENANTS } from '../seed/data';
import { buildArticles, buildPages, buildTags, LEGACY_URLS, legacySlug } from '../seed/build';
import { hashPassword } from '../auth/password';

const clone = <T>(x: T): T => structuredClone(x);
const byNewest = (a: Article, b: Article) => (b.publishedAt ?? '').localeCompare(a.publishedAt ?? '') || b.id - a.id;

// In-memory store backed by the deterministic seed. Used when DATABASE_URL is not set.
// Mirrors the MySQL store; both are exercised by the same unit and end-to-end tests.
export function createMemoryStore(): Store {
  const articles: Article[] = buildArticles();
  const pages: Page[] = buildPages();
  const tags: Tag[] = buildTags();
  const catById = new Map(CATEGORIES.map((c) => [c.id, c]));
  const tenantById = new Map(TENANTS.map((t) => [t.id, t]));
  const adSlots = new Map<number, AdSlots>(TENANTS.map((t) => [t.id, clone(DEFAULT_AD_SLOTS)]));
  const banners: Banner[] = SEED_BANNERS.map((b) => ({ ...b, kind: 'image', adsenseClient: null, adsenseSlot: null, imageObjectKey: null, startsAt: null, endsAt: null, isActive: true, clicks: 0 }));
  const adsTxt = new Map<number, string | null>();
  const redirects: Redirect[] = LEGACY_URLS.map(([tenantId, legacyPath, targetPath]) => ({ tenantId, legacyPath, targetPath, source: 'manual' }));
  const sessions = new Map<string, Session>();
  const idem = new Map<string, { status: number; body: unknown }>();
  const media: Array<MediaAsset & { sha256: string | null }> = [];
  const users: User[] = SEED_USERS.map((u) => ({
    ...u, passwordHash: null, totpSecretEnc: null, totpEnabled: false, failedLogins: 0, lockedUntil: null, lastLoginAt: null, isActive: true,
    tenantId: u.tenantId ?? null,
  }));
  // Seed passwords are hashed once, lazily (scrypt is deliberately slow).
  let ready: Promise<void> | null = null;
  const ensureUsers = () => (ready ??= (async () => {
    const hash = await hashPassword(process.env.SEED_PASSWORD ?? 'lentera-dev-2026');
    for (const u of users) u.passwordHash ??= hash;
  })());

  const authorOf = (id: number) => {
    const u = users.find((x) => x.id === id) ?? AUTHORS.find((x) => x.id === id);
    return { id, displayName: u?.displayName ?? 'Redaksi', role: u?.role ?? 'wartawan' } as ArticleView['author'];
  };
  const view = (a: Article): ArticleView => ({
    ...clone(a),
    publishedAt: a.publishedAt!,
    category: catById.get(a.categoryId)!,
    author: authorOf(a.authorId),
    primaryTenant: tenantById.get(a.primaryTenantId)!,
    tags: tags.filter((t) => a.tagIds.includes(t.id)),
  });
  const live = (tenantId: number) =>
    articles.filter((a) => a.status === 'published' && a.tenantIds.includes(tenantId)).sort(byNewest);
  const filtered = (tenantId: number, o: Omit<ListOptions, 'limit' | 'offset'>) =>
    live(tenantId).filter((a) =>
      (o.categoryId === undefined || a.categoryId === o.categoryId || a.extraCategoryIds.includes(o.categoryId)) &&
      (o.kind === undefined || a.kind === o.kind) &&
      (o.tagId === undefined || a.tagIds.includes(o.tagId)) &&
      !o.excludeIds?.includes(a.id));
  const must = (id: number) => {
    const a = articles.find((x) => x.id === id);
    if (!a) throw new Error(`article ${id} not found`);
    return a;
  };

  return {
    // ---- public ----
    async tenantByHost(host) {
      const name = host.toLowerCase().replace(/:\d+$/, '');
      const direct = TENANTS.find((t) => t.hostname === name);
      if (direct) return direct;
      const alias = TENANT_ALIASES[name];
      return alias ? tenantById.get(alias)! : null;
    },
    async tenantByCode(code) { return TENANTS.find((t) => t.code === code) ?? null; },
    async tenants() { return TENANTS; },
    async categories() { return CATEGORIES; },
    async category(id) { return catById.get(id) ?? null; },
    async tag(slug) { return tags.find((t) => t.slug === slug) ?? null; },
    async article(tenantId, id) {
      const a = live(tenantId).find((x) => x.id === id);
      return a ? view(a) : null;
    },
    async latest(tenantId, o) {
      const off = o.offset ?? 0;
      return filtered(tenantId, o).slice(off, off + o.limit).map(view);
    },
    async countLatest(tenantId, categoryId) { return filtered(tenantId, { categoryId }).length; },
    async mostRead(tenantId, limit) {
      return [...live(tenantId)].sort((a, b) => b.views - a.views || b.id - a.id).slice(0, limit).map(view);
    },
    async search(tenantId, q, limit) {
      const terms = q.toLowerCase().split(/\s+/).filter(Boolean).slice(0, 6); // same cap as mysql.ts
      if (!terms.length) return [];
      return live(tenantId)
        .filter((a) => terms.every((t) => `${a.title} ${a.excerpt}`.toLowerCase().includes(t)))
        .slice(0, limit).map(view);
    },
    async page(tenantId, id) { return pages.find((p) => p.tenantId === tenantId && p.id === id) ?? null; },
    async pages(tenantId) { return pages.filter((p) => p.tenantId === tenantId); },
    async legacyUrl(tenantId, path) {
      return redirects.find((r) => r.tenantId === tenantId && r.legacyPath === path)?.targetPath ?? null;
    },
    async adSlots(tenantId) { return clone(adSlots.get(tenantId) ?? {}); },
    async activeBanners(tenantId, nowIso) {
      return banners.filter((b) => b.tenantId === tenantId && b.isActive &&
        (!b.startsAt || b.startsAt <= nowIso) && (!b.endsAt || b.endsAt > nowIso)).map(clone);
    },
    async recordView(articleId) {
      const a = articles.find((x) => x.id === articleId && x.status === 'published');
      if (a) a.views += 1;
    },
    async recordBannerClick(id) {
      const b = banners.find((x) => x.id === id);
      if (!b) return null;
      b.clicks += 1;
      return clone(b);
    },

    // ---- admin: users and sessions ----
    async userByEmail(email) { await ensureUsers(); return clone(users.find((u) => u.email === email.toLowerCase()) ?? null); },
    async userById(id) { await ensureUsers(); return clone(users.find((u) => u.id === id) ?? null); },
    async users() { await ensureUsers(); return clone(users); },
    async createUser(u) {
      await ensureUsers();
      if (users.some((x) => x.email === u.email)) throw new Error('duplicate email');
      const created: User = { ...u, tenantId: u.tenantId ?? null, id: Math.max(...users.map((x) => x.id)) + 1, totpSecretEnc: null, totpEnabled: false, failedLogins: 0, lockedUntil: null, lastLoginAt: null };
      users.push(created);
      return clone(created);
    },
    async updateUser(id, patch) {
      await ensureUsers();
      const u = users.find((x) => x.id === id);
      if (!u) throw new Error('user not found');
      Object.assign(u, patch);
      return clone(u);
    },
    async createSession(s) { sessions.set(s.tokenHash, clone(s)); },
    async session(h) { return clone(sessions.get(h) ?? null); },
    async updateSession(h, patch) { const s = sessions.get(h); if (s) Object.assign(s, patch); },
    async deleteSession(h) { sessions.delete(h); },
    async deleteUserSessions(userId) { for (const [k, s] of sessions) if (s.userId === userId) sessions.delete(k); },
    async purgeExpired(nowIso) {
      for (const [k, s] of sessions) if (s.expiresAt < nowIso) sessions.delete(k);
      if (idem.size > 10_000) idem.clear(); // memory store has no timestamps per key; bound its size instead
    },

    // ---- admin: articles ----
    async adminArticles(o) {
      const q = o.q?.toLowerCase();
      return articles
        .filter((a) => (o.cursor === undefined || a.id < o.cursor) &&
          (!o.status || a.status === o.status) &&
          (!o.tenantId || a.tenantIds.includes(o.tenantId) || a.primaryTenantId === o.tenantId) &&
          (!o.authorId || a.authorId === o.authorId) &&
          (!q || a.title.toLowerCase().includes(q)))
        .sort((a, b) => b.id - a.id).slice(0, o.limit).map(clone);
    },
    async adminArticle(id) { return clone(articles.find((a) => a.id === id) ?? null); },
    async createArticle(authorId, primaryTenantId, slug, d, nowIso) {
      const a: Article = {
        id: Math.max(...articles.map((x) => x.id)) + 1, primaryTenantId, authorId, slug, ...clone(d),
        status: 'draft', publishedAt: null, firstPublishedAt: null, updatedAt: nowIso, tenantIds: [], views: 0,
      };
      articles.push(a);
      return clone(a);
    },
    async updateArticle(id, patch, nowIso) {
      const a = must(id);
      Object.assign(a, clone(patch), { updatedAt: nowIso });
      return clone(a);
    },
    async publishArticle(id, tenantIds, primaryTenantId, _userId, nowIso) {
      const a = must(id);
      Object.assign(a, {
        status: 'published', publishedAt: a.publishedAt ?? nowIso, firstPublishedAt: a.firstPublishedAt ?? nowIso,
        primaryTenantId, tenantIds: [...new Set(tenantIds)], updatedAt: nowIso,
      });
      return clone(a);
    },
    async setArticleTenants(id, tenantIds, _userId, nowIso) {
      const a = must(id);
      Object.assign(a, { tenantIds: [...new Set(tenantIds)], updatedAt: nowIso });
      return clone(a);
    },
    async unpublishArticle(id, _userId, nowIso) {
      const a = must(id);
      Object.assign(a, { status: 'unpublished', updatedAt: nowIso });
      return clone(a);
    },

    // ---- admin: tags, idempotency, ads, redirects, media ----
    async tags() { return clone(tags); },
    async ensureTags(names) {
      return names.map((name) => {
        const slug = legacySlug(name);
        let t = tags.find((x) => x.slug === slug);
        if (!t) { t = { id: Math.max(0, ...tags.map((x) => x.id)) + 1, name, slug }; tags.push(t); }
        return clone(t);
      });
    },
    async idempotency(userId, keyHash) { return clone(idem.get(`${userId}:${keyHash}`) ?? null); },
    async saveIdempotency(userId, keyHash, status, body) { idem.set(`${userId}:${keyHash}`, clone({ status, body })); },
    async setAdSlots(tenantId, slots) { adSlots.set(tenantId, clone(slots)); },
    async adsTxt(tenantId) { return adsTxt.get(tenantId) ?? null; },
    async setAdsTxt(tenantId, text) { adsTxt.set(tenantId, text); },
    async banners(tenantId) { return clone(banners.filter((b) => b.tenantId === tenantId)); },
    async banner(id) { return clone(banners.find((b) => b.id === id) ?? null); },
    async saveBanner(b) {
      if (b.id !== undefined) {
        const existing = banners.find((x) => x.id === b.id);
        if (existing) { Object.assign(existing, b); return clone(existing); }
      }
      const created: Banner = { ...b, id: b.id ?? Math.max(0, ...banners.map((x) => x.id)) + 1, clicks: 0 };
      banners.push(created);
      return clone(created);
    },
    async redirects(tenantId) { return clone(redirects.filter((r) => r.tenantId === tenantId)); },
    async saveRedirect(r) {
      const i = redirects.findIndex((x) => x.tenantId === r.tenantId && x.legacyPath === r.legacyPath);
      if (i >= 0) redirects[i] = clone(r); else redirects.push(clone(r));
    },
    async deleteRedirect(tenantId, legacyPath) {
      const i = redirects.findIndex((x) => x.tenantId === tenantId && x.legacyPath === legacyPath);
      if (i < 0) return false;
      redirects.splice(i, 1);
      return true;
    },
    async recordMedia(m) {
      if (media.some((x) => x.objectKey === m.objectKey)) return;
      media.push({ id: media.length + 1, objectKey: m.objectKey, mimeType: m.mimeType, byteSize: m.byteSize, sha256: m.sha256, createdAt: new Date().toISOString() });
    },
    async mediaBySha256(sha256) {
      const m = media.find((x) => x.sha256 === sha256);
      return m ? { id: m.id, objectKey: m.objectKey, mimeType: m.mimeType, byteSize: m.byteSize, createdAt: m.createdAt } : null;
    },
    async listMedia(o) {
      return media
        .filter((x) => x.mimeType.startsWith(o.mimePrefix) && (o.beforeId === undefined || x.id < o.beforeId))
        .sort((a, b) => b.id - a.id).slice(0, o.limit)
        .map(({ id, objectKey, mimeType, byteSize, createdAt }) => ({ id, objectKey, mimeType, byteSize, createdAt }));
    },
  };
}

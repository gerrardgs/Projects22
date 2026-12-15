import mysql, { type Pool, type PoolConnection, type RowDataPacket } from 'mysql2/promise';
import type {
  AdSlots, Article, ArticleView, Banner, Category, ListOptions, MediaAsset, Page, Redirect, Session, Store, Tag, Tenant, User,
} from '../types';
import { legacySlug } from '../seed/build';

// MySQL 8.4 store over db/schema.sql. Every query is parameterised. Timestamps are UTC
// (docs/CODE_STYLE.md): the pool sets time_zone and mysql2 converts Date values with timezone 'Z'.
export function createMysqlStore(url: string): Store {
  const pool: Pool = mysql.createPool({ uri: url, connectionLimit: 10, timezone: 'Z' });
  pool.on('connection', (conn) => { conn.query("SET time_zone = '+00:00'"); });

  const q = async <T extends RowDataPacket>(sql: string, params: unknown[] = [], c: Pool | PoolConnection = pool) =>
    (await c.query<T[]>(sql, params))[0];
  const iso = (d: Date | string | null) => (d ? new Date(d).toISOString() : null);
  const ids = (s: unknown) => String(s ?? '').split(',').filter(Boolean).map(Number);
  const MEDIA_COLS = 'SELECT id, object_key, mime_type, byte_size, created_at FROM media_assets';
  const mediaRow = (r: RowDataPacket): MediaAsset => ({
    id: Number(r.id), objectKey: r.object_key, mimeType: r.mime_type,
    byteSize: r.byte_size === null ? null : Number(r.byte_size), createdAt: iso(r.created_at)!,
  });

  async function tx<T>(fn: (c: PoolConnection) => Promise<T>): Promise<T> {
    const c = await pool.getConnection();
    try {
      await c.beginTransaction();
      const r = await fn(c);
      await c.commit();
      return r;
    } catch (e) {
      await c.rollback();
      throw e;
    } finally {
      c.release();
    }
  }

  const tenantRow = (r: RowDataPacket): Tenant => ({ id: r.id, code: r.code, hostname: r.hostname, displayName: r.display_name, tagline: r.tagline ?? '' });

  const ARTICLE_COLS = `a.id, a.primary_tenant_id, a.category_id, a.author_id, a.title, a.slug, a.excerpt, a.body_html,
    a.status, a.published_at, a.first_published_at, a.updated_at, a.ai_assisted, a.kind, a.video_object_key,
    a.cover_object_key, COALESCE(s.views, 0) AS views,
    (SELECT GROUP_CONCAT(x.tenant_id) FROM article_tenants x WHERE x.article_id = a.id) AS tenant_ids,
    (SELECT GROUP_CONCAT(x.category_id) FROM article_categories x WHERE x.article_id = a.id) AS extra_cat_ids,
    (SELECT GROUP_CONCAT(x.tag_id) FROM article_tags x WHERE x.article_id = a.id) AS tag_ids`;

  const articleRow = (r: RowDataPacket): Article => ({
    id: Number(r.id), primaryTenantId: r.primary_tenant_id, categoryId: r.category_id, authorId: r.author_id,
    title: r.title, slug: r.slug, excerpt: r.excerpt ?? '', bodyHtml: r.body_html, status: r.status,
    publishedAt: iso(r.published_at), firstPublishedAt: iso(r.first_published_at), updatedAt: iso(r.updated_at)!,
    aiAssisted: Boolean(r.ai_assisted), kind: r.kind, videoObjectKey: r.video_object_key, coverObjectKey: r.cover_object_key,
    tenantIds: ids(r.tenant_ids), extraCategoryIds: ids(r.extra_cat_ids), tagIds: ids(r.tag_ids), views: Number(r.views),
  });

  // Public list query: published + displayed on the tenant.
  const PUBLIC_FROM = `FROM articles a
    JOIN article_tenants at ON at.article_id = a.id AND at.tenant_id = ?
    LEFT JOIN article_stats s ON s.article_id = a.id
    WHERE a.status = 'published'`;

  async function toViews(rows: RowDataPacket[]): Promise<ArticleView[]> {
    if (!rows.length) return [];
    const list = rows.map(articleRow);
    const [cats, users, tenants, tags] = await Promise.all([
      q('SELECT id, name, slug FROM categories WHERE id IN (?)', [[...new Set(list.map((a) => a.categoryId))]]),
      q('SELECT id, display_name, role FROM users WHERE id IN (?)', [[...new Set(list.map((a) => a.authorId))]]),
      q('SELECT * FROM tenants WHERE id IN (?)', [[...new Set(list.map((a) => a.primaryTenantId))]]),
      list.some((a) => a.tagIds.length) ? q('SELECT id, name, slug FROM tags WHERE id IN (?)', [[...new Set(list.flatMap((a) => a.tagIds))]]) : Promise.resolve([] as RowDataPacket[]),
    ]);
    const cat = new Map(cats.map((c) => [c.id, c as unknown as Category]));
    const usr = new Map(users.map((u) => [u.id, { id: u.id, displayName: u.display_name, role: u.role }]));
    const ten = new Map(tenants.map((t) => [t.id, tenantRow(t)]));
    const tag = new Map(tags.map((t) => [t.id, t as unknown as Tag]));
    return list.map((a) => ({
      ...a, publishedAt: a.publishedAt!, category: cat.get(a.categoryId)!,
      author: usr.get(a.authorId) ?? { id: a.authorId, displayName: 'Redaksi', role: 'wartawan' },
      primaryTenant: ten.get(a.primaryTenantId)!, tags: a.tagIds.map((id) => tag.get(id)!).filter(Boolean),
    }));
  }

  const listWhere = (o: Omit<ListOptions, 'limit' | 'offset'>) => {
    let sql = '';
    const params: unknown[] = [];
    if (o.categoryId !== undefined) {
      sql += ' AND (a.category_id = ? OR EXISTS (SELECT 1 FROM article_categories ac WHERE ac.article_id = a.id AND ac.category_id = ?))';
      params.push(o.categoryId, o.categoryId);
    }
    if (o.kind) { sql += ' AND a.kind = ?'; params.push(o.kind); }
    if (o.tagId !== undefined) { sql += ' AND EXISTS (SELECT 1 FROM article_tags t WHERE t.article_id = a.id AND t.tag_id = ?)'; params.push(o.tagId); }
    if (o.excludeIds?.length) { sql += ' AND a.id NOT IN (?)'; params.push(o.excludeIds); }
    return { sql, params };
  };

  const userRow = (r: RowDataPacket): User => ({
    id: r.id, email: r.email, displayName: r.display_name, role: r.role, passwordHash: r.password_hash,
    totpSecretEnc: r.totp_secret_enc ? Buffer.from(r.totp_secret_enc).toString('utf8') : null,
    totpEnabled: Boolean(r.totp_enabled), failedLogins: r.failed_logins, lockedUntil: iso(r.locked_until),
    lastLoginAt: iso(r.last_login_at), isActive: Boolean(r.is_active), tenantId: r.tenant_id ?? null,
  });
  const bannerRow = (r: RowDataPacket): Banner => ({
    id: r.id, tenantId: r.tenant_id, slotCode: r.slot_code, title: r.title, kind: r.kind ?? 'image',
    adsenseClient: r.adsense_client ?? null, adsenseSlot: r.adsense_slot ?? null, imageObjectKey: r.image_object_key,
    targetUrl: r.target_url, startsAt: iso(r.starts_at), endsAt: iso(r.ends_at), isActive: Boolean(r.is_active), clicks: Number(r.clicks),
  });
  const adminArticleById = async (id: number, c: Pool | PoolConnection = pool) => {
    const rows = await q(`SELECT ${ARTICLE_COLS} FROM articles a LEFT JOIN article_stats s ON s.article_id = a.id WHERE a.id = ?`, [id], c);
    return rows[0] ? articleRow(rows[0]) : null;
  };
  async function replacePivots(c: PoolConnection, id: number, extraCategoryIds?: number[], tagIds?: number[]) {
    if (extraCategoryIds) {
      await c.query('DELETE FROM article_categories WHERE article_id = ?', [id]);
      if (extraCategoryIds.length) await c.query('INSERT INTO article_categories (article_id, category_id) VALUES ?', [extraCategoryIds.map((x) => [id, x])]);
    }
    if (tagIds) {
      await c.query('DELETE FROM article_tags WHERE article_id = ?', [id]);
      if (tagIds.length) await c.query('INSERT INTO article_tags (article_id, tag_id) VALUES ?', [tagIds.map((x) => [id, x])]);
    }
  }
  const log = (c: PoolConnection, articleId: number, tenantId: number | null, userId: number, action: string, at: string) =>
    c.query('INSERT INTO publish_log (article_id, tenant_id, user_id, action, at) VALUES (?, ?, ?, ?, ?)', [articleId, tenantId, userId, action, new Date(at)]);

  return {
    // ---- public ----
    async tenantByHost(host) {
      const name = host.toLowerCase().replace(/:\d+$/, '');
      const rows = await q(`SELECT t.* FROM tenants t LEFT JOIN tenant_aliases al ON al.tenant_id = t.id
        WHERE t.is_active AND (t.hostname = ? OR al.hostname = ?) LIMIT 1`, [name, name]);
      return rows[0] ? tenantRow(rows[0]) : null;
    },
    async tenantByCode(code) {
      const rows = await q('SELECT * FROM tenants WHERE code = ? AND is_active', [code]);
      return rows[0] ? tenantRow(rows[0]) : null;
    },
    async tenants() { return (await q('SELECT * FROM tenants WHERE is_active ORDER BY id')).map(tenantRow); },
    async categories() { return (await q('SELECT id, name, slug FROM categories ORDER BY id')) as unknown as Category[]; },
    async category(id) { return ((await q('SELECT id, name, slug FROM categories WHERE id = ?', [id]))[0] as unknown as Category) ?? null; },
    async tag(slug) { return ((await q('SELECT id, name, slug FROM tags WHERE slug = ?', [slug]))[0] as unknown as Tag) ?? null; },
    async article(tenantId, id) {
      return (await toViews(await q(`SELECT ${ARTICLE_COLS} ${PUBLIC_FROM} AND a.id = ?`, [tenantId, id])))[0] ?? null;
    },
    async latest(tenantId, o) {
      const w = listWhere(o);
      return toViews(await q(`SELECT ${ARTICLE_COLS} ${PUBLIC_FROM}${w.sql} ORDER BY a.published_at DESC, a.id DESC LIMIT ? OFFSET ?`,
        [tenantId, ...w.params, o.limit, o.offset ?? 0]));
    },
    async countLatest(tenantId, categoryId) {
      const w = listWhere({ categoryId });
      return Number((await q(`SELECT COUNT(*) AS n ${PUBLIC_FROM}${w.sql}`, [tenantId, ...w.params]))[0].n);
    },
    // Walks ix_stats_views from the top instead of sorting every published article (772 ms -> ~30 ms on
    // the 75k-article vendor import). STRAIGHT_JOIN pins that order: after a re-import the optimizer
    // otherwise starts from article_tenants and sorts all rows again (seen: 8-14 s under load).
    // Articles without a stats row have 0 views and only fill the tail.
    async mostRead(tenantId, limit) {
      const top = await q(`SELECT ${ARTICLE_COLS} FROM article_stats s
        STRAIGHT_JOIN articles a ON a.id = s.article_id AND a.status = 'published'
        STRAIGHT_JOIN article_tenants at ON at.article_id = a.id AND at.tenant_id = ?
        ORDER BY s.views DESC, s.article_id DESC LIMIT ?`, [tenantId, limit]);
      const rest = top.length < limit
        ? await q(`SELECT ${ARTICLE_COLS} ${PUBLIC_FROM} AND s.article_id IS NULL ORDER BY a.id DESC LIMIT ?`, [tenantId, limit - top.length])
        : [];
      return toViews([...top, ...rest]);
    },
    async search(tenantId, text, limit) {
      const terms = text.split(/\s+/).filter(Boolean).slice(0, 6);
      if (!terms.length) return [];
      const cond = terms.map(() => ` AND CONCAT(a.title, ' ', COALESCE(a.excerpt, '')) LIKE ?`).join('');
      const params = terms.map((t) => `%${t.replace(/[\\%_]/g, (m) => `\\${m}`)}%`);
      return toViews(await q(`SELECT ${ARTICLE_COLS} ${PUBLIC_FROM}${cond} ORDER BY a.published_at DESC LIMIT ?`, [tenantId, ...params, limit]));
    },
    async page(tenantId, id) {
      const r = (await q('SELECT tenant_id, id, title, slug, body_html FROM pages WHERE tenant_id = ? AND id = ?', [tenantId, id]))[0];
      return r ? ({ tenantId: r.tenant_id, id: r.id, title: r.title, slug: r.slug, bodyHtml: r.body_html } as Page) : null;
    },
    async pages(tenantId) {
      return (await q('SELECT tenant_id, id, title, slug, body_html FROM pages WHERE tenant_id = ? ORDER BY id', [tenantId]))
        .map((r) => ({ tenantId: r.tenant_id, id: r.id, title: r.title, slug: r.slug, bodyHtml: r.body_html }));
    },
    async legacyUrl(tenantId, path) {
      return (await q('SELECT target_path FROM legacy_url_lookup WHERE tenant_id = ? AND path_sha256 = UNHEX(SHA2(?, 256))', [tenantId, path]))[0]?.target_path ?? null;
    },
    async adSlots(tenantId) {
      return ((await q('SELECT ad_slots_config FROM tenant_configs WHERE tenant_id = ?', [tenantId]))[0]?.ad_slots_config ?? {}) as AdSlots;
    },
    async activeBanners(tenantId, nowIso) {
      const now = new Date(nowIso);
      return (await q(`SELECT * FROM ad_banners WHERE tenant_id = ? AND is_active
        AND (starts_at IS NULL OR starts_at <= ?) AND (ends_at IS NULL OR ends_at > ?)`, [tenantId, now, now])).map(bannerRow);
    },
    async recordView(articleId) {
      await pool.query(`INSERT INTO article_stats (article_id, views)
        SELECT id, 1 FROM articles WHERE id = ? AND status = 'published'
        ON DUPLICATE KEY UPDATE views = views + 1`, [articleId]);
    },
    async recordBannerClick(id) {
      await pool.query('UPDATE ad_banners SET clicks = clicks + 1 WHERE id = ?', [id]);
      const r = (await q('SELECT * FROM ad_banners WHERE id = ?', [id]))[0];
      return r ? bannerRow(r) : null;
    },

    // ---- admin: users and sessions ----
    async userByEmail(email) { const r = (await q('SELECT * FROM users WHERE email = ?', [email.toLowerCase()]))[0]; return r ? userRow(r) : null; },
    async userById(id) { const r = (await q('SELECT * FROM users WHERE id = ?', [id]))[0]; return r ? userRow(r) : null; },
    async users() { return (await q('SELECT * FROM users ORDER BY id')).map(userRow); },
    async createUser(u) {
      const [res] = await pool.query<mysql.ResultSetHeader>(
        'INSERT INTO users (email, display_name, role, password_hash, is_active, tenant_id) VALUES (?, ?, ?, ?, ?, ?)',
        [u.email.toLowerCase(), u.displayName, u.role, u.passwordHash, u.isActive, u.tenantId ?? null]);
      return userRow((await q('SELECT * FROM users WHERE id = ?', [res.insertId]))[0]);
    },
    async updateUser(id, patch) {
      const map: Record<string, string> = {
        failedLogins: 'failed_logins', lockedUntil: 'locked_until', lastLoginAt: 'last_login_at', totpSecretEnc: 'totp_secret_enc',
        totpEnabled: 'totp_enabled', isActive: 'is_active', passwordHash: 'password_hash', role: 'role', displayName: 'display_name',
      };
      const sets: string[] = [];
      const vals: unknown[] = [];
      for (const [k, v] of Object.entries(patch)) {
        sets.push(`${map[k]} = ?`);
        vals.push(k === 'lockedUntil' || k === 'lastLoginAt' ? (v ? new Date(v as string) : null) : k === 'totpSecretEnc' ? (v ? Buffer.from(v as string, 'utf8') : null) : v);
      }
      if (sets.length) await pool.query(`UPDATE users SET ${sets.join(', ')} WHERE id = ?`, [...vals, id]);
      return userRow((await q('SELECT * FROM users WHERE id = ?', [id]))[0]);
    },
    async createSession(s) {
      await pool.query(`INSERT INTO sessions (token_sha256, user_id, csrf_token, mfa_passed, created_at, last_seen_at, expires_at)
        VALUES (UNHEX(?), ?, ?, ?, ?, ?, ?)`, [s.tokenHash, s.userId, s.csrfToken, s.mfaPassed, new Date(s.createdAt), new Date(s.lastSeenAt), new Date(s.expiresAt)]);
    },
    async session(h) {
      const r = (await q('SELECT *, HEX(token_sha256) AS h FROM sessions WHERE token_sha256 = UNHEX(?)', [h]))[0];
      return r ? { tokenHash: String(r.h).toLowerCase(), userId: r.user_id, csrfToken: r.csrf_token, mfaPassed: Boolean(r.mfa_passed),
        createdAt: iso(r.created_at)!, lastSeenAt: iso(r.last_seen_at)!, expiresAt: iso(r.expires_at)! } as Session : null;
    },
    async updateSession(h, patch) {
      if (patch.lastSeenAt) await pool.query('UPDATE sessions SET last_seen_at = ? WHERE token_sha256 = UNHEX(?)', [new Date(patch.lastSeenAt), h]);
      if (patch.mfaPassed !== undefined) await pool.query('UPDATE sessions SET mfa_passed = ? WHERE token_sha256 = UNHEX(?)', [patch.mfaPassed, h]);
    },
    async deleteSession(h) { await pool.query('DELETE FROM sessions WHERE token_sha256 = UNHEX(?)', [h]); },
    async deleteUserSessions(userId) { await pool.query('DELETE FROM sessions WHERE user_id = ?', [userId]); },
    async purgeExpired(nowIso) {
      const now = new Date(nowIso);
      await pool.query('DELETE FROM sessions WHERE expires_at < ?', [now]);
      await pool.query('DELETE FROM idempotency_keys WHERE created_at < ?', [new Date(now.getTime() - 24 * 3600_000)]);
    },

    // ---- admin: articles ----
    async adminArticles(o) {
      let sql = `SELECT ${ARTICLE_COLS} FROM articles a LEFT JOIN article_stats s ON s.article_id = a.id WHERE 1 = 1`;
      const p: unknown[] = [];
      if (o.cursor !== undefined) { sql += ' AND a.id < ?'; p.push(o.cursor); }
      if (o.status) { sql += ' AND a.status = ?'; p.push(o.status); }
      if (o.tenantId) { sql += ' AND (a.primary_tenant_id = ? OR EXISTS (SELECT 1 FROM article_tenants x WHERE x.article_id = a.id AND x.tenant_id = ?))'; p.push(o.tenantId, o.tenantId); }
      if (o.authorId) { sql += ' AND a.author_id = ?'; p.push(o.authorId); }
      if (o.q) { sql += ' AND a.title LIKE ?'; p.push(`%${o.q.replace(/[\\%_]/g, (m) => `\\${m}`)}%`); }
      sql += ' ORDER BY a.id DESC LIMIT ?';
      p.push(o.limit);
      return (await q(sql, p)).map(articleRow);
    },
    adminArticle: (id) => adminArticleById(id),
    async createArticle(authorId, primaryTenantId, slug, d, nowIso) {
      return tx(async (c) => {
        const [res] = await c.query<mysql.ResultSetHeader>(`INSERT INTO articles (primary_tenant_id, category_id, author_id, title, slug, excerpt,
          body_html, status, ai_assisted, kind, video_object_key, cover_object_key, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, 'draft', ?, ?, ?, ?, ?)`,
          [primaryTenantId, d.categoryId, authorId, d.title, slug, d.excerpt, d.bodyHtml, d.aiAssisted, d.kind, d.videoObjectKey, d.coverObjectKey, new Date(nowIso)]);
        await replacePivots(c, res.insertId, d.extraCategoryIds, d.tagIds);
        return (await adminArticleById(res.insertId, c))!;
      });
    },
    async updateArticle(id, patch, nowIso) {
      return tx(async (c) => {
        const map: Record<string, string> = {
          title: 'title', excerpt: 'excerpt', bodyHtml: 'body_html', categoryId: 'category_id', kind: 'kind', videoObjectKey: 'video_object_key',
          coverObjectKey: 'cover_object_key', aiAssisted: 'ai_assisted', slug: 'slug', status: 'status',
        };
        const sets = ['updated_at = ?'];
        const vals: unknown[] = [new Date(nowIso)];
        for (const [k, v] of Object.entries(patch)) if (map[k]) { sets.push(`${map[k]} = ?`); vals.push(v); }
        await c.query(`UPDATE articles SET ${sets.join(', ')} WHERE id = ?`, [...vals, id]);
        await replacePivots(c, id, patch.extraCategoryIds, patch.tagIds);
        return (await adminArticleById(id, c))!;
      });
    },
    async publishArticle(id, tenantIds, primaryTenantId, userId, nowIso) {
      return tx(async (c) => {
        const now = new Date(nowIso);
        await c.query(`UPDATE articles SET status = 'published', published_at = COALESCE(published_at, ?),
          first_published_at = COALESCE(first_published_at, ?), primary_tenant_id = ?, updated_at = ? WHERE id = ?`,
          [now, now, primaryTenantId, now, id]);
        await c.query('DELETE FROM article_tenants WHERE article_id = ? AND tenant_id NOT IN (?)', [id, tenantIds]);
        await c.query('INSERT IGNORE INTO article_tenants (article_id, tenant_id, displayed_at) VALUES ?', [tenantIds.map((t) => [id, t, now])]);
        await c.query('INSERT IGNORE INTO article_stats (article_id, views) VALUES (?, 0)', [id]);
        for (const t of tenantIds) await log(c, id, t, userId, 'publish', nowIso);
        return (await adminArticleById(id, c))!;
      });
    },
    async setArticleTenants(id, tenantIds, userId, nowIso) {
      return tx(async (c) => {
        const now = new Date(nowIso);
        const before = ids((await q('SELECT GROUP_CONCAT(tenant_id) AS t FROM article_tenants WHERE article_id = ?', [id], c))[0]?.t);
        await c.query('DELETE FROM article_tenants WHERE article_id = ? AND tenant_id NOT IN (?)', [id, tenantIds]);
        await c.query('INSERT IGNORE INTO article_tenants (article_id, tenant_id, displayed_at) VALUES ?', [tenantIds.map((t) => [id, t, now])]);
        await c.query('UPDATE articles SET updated_at = ? WHERE id = ?', [now, id]);
        for (const t of tenantIds.filter((x) => !before.includes(x))) await log(c, id, t, userId, 'attach_tenant', nowIso);
        for (const t of before.filter((x) => !tenantIds.includes(x))) await log(c, id, t, userId, 'detach_tenant', nowIso);
        return (await adminArticleById(id, c))!;
      });
    },
    async unpublishArticle(id, userId, nowIso) {
      return tx(async (c) => {
        await c.query(`UPDATE articles SET status = 'unpublished', updated_at = ? WHERE id = ?`, [new Date(nowIso), id]);
        await log(c, id, null, userId, 'unpublish', nowIso);
        return (await adminArticleById(id, c))!;
      });
    },

    // ---- admin: tags, idempotency, ads, redirects, media ----
    async tags() { return (await q('SELECT id, name, slug FROM tags ORDER BY name')) as unknown as Tag[]; },
    async ensureTags(names) {
      const out: Tag[] = [];
      for (const name of names) {
        const slug = legacySlug(name);
        await pool.query('INSERT IGNORE INTO tags (name, slug) VALUES (?, ?)', [name, slug]);
        out.push((await q('SELECT id, name, slug FROM tags WHERE slug = ?', [slug]))[0] as unknown as Tag);
      }
      return out;
    },
    async idempotency(userId, keyHash) {
      const r = (await q('SELECT status_code, response_json FROM idempotency_keys WHERE user_id = ? AND key_sha256 = UNHEX(?)', [userId, keyHash]))[0];
      return r ? { status: r.status_code, body: r.response_json } : null;
    },
    async saveIdempotency(userId, keyHash, status, body) {
      await pool.query('INSERT IGNORE INTO idempotency_keys (user_id, key_sha256, status_code, response_json) VALUES (?, UNHEX(?), ?, ?)',
        [userId, keyHash, status, JSON.stringify(body)]);
    },
    async setAdSlots(tenantId, slots) {
      await pool.query(`INSERT INTO tenant_configs (tenant_id, ad_slots_config) VALUES (?, ?)
        ON DUPLICATE KEY UPDATE ad_slots_config = VALUES(ad_slots_config)`, [tenantId, JSON.stringify(slots)]);
    },
    async adsTxt(tenantId) {
      return (await q('SELECT ads_txt FROM tenant_configs WHERE tenant_id = ?', [tenantId]))[0]?.ads_txt ?? null;
    },
    async setAdsTxt(tenantId, text) {
      await pool.query(`INSERT INTO tenant_configs (tenant_id, ads_txt) VALUES (?, ?)
        ON DUPLICATE KEY UPDATE ads_txt = VALUES(ads_txt)`, [tenantId, text]);
    },
    async banners(tenantId) { return (await q('SELECT * FROM ad_banners WHERE tenant_id = ? ORDER BY id', [tenantId])).map(bannerRow); },
    async banner(id) { const r = (await q('SELECT * FROM ad_banners WHERE id = ?', [id]))[0]; return r ? bannerRow(r) : null; },
    async saveBanner(b) {
      const vals = [b.tenantId, b.slotCode, b.title, b.kind, b.adsenseClient, b.adsenseSlot, b.imageObjectKey, b.targetUrl, b.startsAt ? new Date(b.startsAt) : null, b.endsAt ? new Date(b.endsAt) : null, b.isActive];
      let id = b.id;
      if (id !== undefined && (await q('SELECT id FROM ad_banners WHERE id = ?', [id]))[0]) {
        await pool.query(`UPDATE ad_banners SET tenant_id = ?, slot_code = ?, title = ?, kind = ?, adsense_client = ?, adsense_slot = ?,
          image_object_key = ?, target_url = ?, starts_at = ?, ends_at = ?, is_active = ? WHERE id = ?`, [...vals, id]);
      } else {
        const [res] = await pool.query<mysql.ResultSetHeader>(`INSERT INTO ad_banners (${id !== undefined ? 'id, ' : ''}tenant_id, slot_code, title,
          kind, adsense_client, adsense_slot, image_object_key, target_url, starts_at, ends_at, is_active)
          VALUES (${id !== undefined ? '?, ' : ''}?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          id !== undefined ? [id, ...vals] : vals);
        id = res.insertId;
      }
      return bannerRow((await q('SELECT * FROM ad_banners WHERE id = ?', [id]))[0]);
    },
    async redirects(tenantId) {
      return (await q('SELECT tenant_id, legacy_path, target_path, source FROM legacy_url_lookup WHERE tenant_id = ? ORDER BY legacy_path', [tenantId]))
        .map((r) => ({ tenantId: r.tenant_id, legacyPath: r.legacy_path, targetPath: r.target_path, source: r.source } as Redirect));
    },
    async saveRedirect(r) {
      await pool.query(`INSERT INTO legacy_url_lookup (tenant_id, path_sha256, legacy_path, target_path, source)
        VALUES (?, UNHEX(SHA2(?, 256)), ?, ?, ?) ON DUPLICATE KEY UPDATE target_path = VALUES(target_path), source = VALUES(source)`,
        [r.tenantId, r.legacyPath, r.legacyPath, r.targetPath, r.source]);
    },
    async deleteRedirect(tenantId, legacyPath) {
      const [res] = await pool.query<mysql.ResultSetHeader>('DELETE FROM legacy_url_lookup WHERE tenant_id = ? AND path_sha256 = UNHEX(SHA2(?, 256))', [tenantId, legacyPath]);
      return res.affectedRows > 0;
    },
    async recordMedia(m) {
      await pool.query(`INSERT INTO media_assets (object_key, mime_type, byte_size, uploaded_by, sha256) VALUES (?, ?, ?, ?, UNHEX(?))
        ON DUPLICATE KEY UPDATE mime_type = VALUES(mime_type)`, [m.objectKey, m.mimeType, m.byteSize, m.uploadedBy, m.sha256]);
    },
    async mediaBySha256(sha256) {
      const rows = await q(`${MEDIA_COLS} WHERE sha256 = UNHEX(?) ORDER BY id LIMIT 1`, [sha256]);
      return rows.length ? mediaRow(rows[0]) : null;
    },
    async listMedia(o) {
      const rows = await q(`${MEDIA_COLS} WHERE mime_type LIKE ? AND id < ? ORDER BY id DESC LIMIT ?`,
        [`${o.mimePrefix}%`, o.beforeId ?? Number.MAX_SAFE_INTEGER, o.limit]);
      return rows.map(mediaRow);
    },
  };
}

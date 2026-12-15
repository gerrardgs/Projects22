// Mirrors db/schema.sql. Keep field names aligned with columns (camelCase here, snake_case there).

export type Tenant = {
  id: number;
  code: string;
  hostname: string;
  displayName: string;
  tagline: string;
};

export type Category = {
  id: number;
  name: string;
  slug: string; // exact legacy casing, e.g. "Human-Interest"
};

export type Tag = { id: number; name: string; slug: string };

export type Role = 'admin' | 'redaktur' | 'wartawan' | 'iklan';

export type Author = {
  id: number;
  displayName: string;
  role: Role;
};

export type ArticleStatus = 'draft' | 'review' | 'published' | 'unpublished';
export type ArticleKind = 'news' | 'reel';

export type Article = {
  id: number;
  primaryTenantId: number;
  categoryId: number;
  authorId: number;
  title: string;
  slug: string;
  excerpt: string;
  bodyHtml: string;
  status: ArticleStatus;
  publishedAt: string | null; // ISO 8601 UTC
  firstPublishedAt: string | null; // slug frozen from here on (BR-02)
  updatedAt: string;
  aiAssisted: boolean;
  kind: ArticleKind;
  videoObjectKey: string | null;
  coverObjectKey: string | null;
  tenantIds: number[];
  extraCategoryIds: number[];
  tagIds: number[];
  views: number;
};

export type Page = {
  id: number;
  tenantId: number;
  title: string;
  slug: string;
  bodyHtml: string;
};

// Public views only ever contain published articles, so publishedAt is guaranteed.
export type ArticleView = Article & {
  publishedAt: string;
  category: Category;
  author: Author;
  primaryTenant: Tenant;
  tags: Tag[];
};

export type ListOptions = {
  limit: number;
  offset?: number;
  categoryId?: number;
  excludeIds?: number[];
  kind?: ArticleKind;
  tagId?: number;
};

export type AdSlot = { width: number; height: number };
export type AdSlots = Record<string, AdSlot>;

export type Banner = {
  id: number;
  tenantId: number;
  slotCode: string;
  title: string;
  kind: 'image' | 'adsense';             // adsense: rendered from the two ids below by a fixed template
  adsenseClient: string | null;           // ca-pub-...
  adsenseSlot: string | null;             // numeric ad unit id
  imageObjectKey: string | null;
  targetUrl: string | null;
  startsAt: string | null;
  endsAt: string | null;
  isActive: boolean;
  clicks: number;
};

export type Redirect = { tenantId: number; legacyPath: string; targetPath: string; source: 'sitemap' | 'gsc' | 'log' | 'manual' };

// One row per file in the central media store (cdn.lentera.co). Every domain references the same key.
export type MediaAsset = { id: number; objectKey: string; mimeType: string; byteSize: number | null; createdAt: string };

export interface Repository {
  tenantByHost(host: string): Promise<Tenant | null>;
  tenantByCode(code: string): Promise<Tenant | null>;
  tenants(): Promise<Tenant[]>;
  categories(): Promise<Category[]>;
  category(id: number): Promise<Category | null>;
  tag(slug: string): Promise<Tag | null>;
  // Tenant scoped: returns null when the article is not displayed on this tenant (article_tenants)
  // or is not published.
  article(tenantId: number, id: number): Promise<ArticleView | null>;
  latest(tenantId: number, opts: ListOptions): Promise<ArticleView[]>;
  countLatest(tenantId: number, categoryId?: number): Promise<number>;
  mostRead(tenantId: number, limit: number): Promise<ArticleView[]>;
  search(tenantId: number, q: string, limit: number): Promise<ArticleView[]>;
  page(tenantId: number, id: number): Promise<Page | null>;
  pages(tenantId: number): Promise<Page[]>;
  legacyUrl(tenantId: number, path: string): Promise<string | null>;
  adSlots(tenantId: number): Promise<AdSlots>;
  activeBanners(tenantId: number, nowIso: string): Promise<Banner[]>;
  // Writes that the public site performs.
  recordView(articleId: number): Promise<void>;
  recordBannerClick(id: number): Promise<Banner | null>;
}

// ---- Admin side ----

export type User = {
  id: number;
  email: string;
  displayName: string;
  role: Role;
  passwordHash: string | null;
  totpSecretEnc: string | null; // base64 of iv|tag|ciphertext
  totpEnabled: boolean;
  failedLogins: number;
  lockedUntil: string | null;
  lastLoginAt: string | null;
  isActive: boolean;
  tenantId: number | null;                // domain scope for ad staff; null = every domain
};

export type Session = {
  tokenHash: string; // hex sha256 of the cookie token
  userId: number;
  csrfToken: string;
  mfaPassed: boolean;
  createdAt: string;
  lastSeenAt: string;
  expiresAt: string;
};

export type ArticleDraft = {
  title: string;
  excerpt: string;
  bodyHtml: string;
  categoryId: number;
  kind: ArticleKind;
  videoObjectKey: string | null;
  coverObjectKey: string | null;
  aiAssisted: boolean;
  extraCategoryIds: number[];
  tagIds: number[];
};

export type AdminListOptions = {
  limit: number;
  cursor?: number; // id: returns items with id < cursor
  status?: ArticleStatus;
  tenantId?: number;
  authorId?: number;
  q?: string;
};

export interface AdminRepository {
  userByEmail(email: string): Promise<User | null>;
  userById(id: number): Promise<User | null>;
  users(): Promise<User[]>;
  createUser(u: Omit<User, 'id' | 'failedLogins' | 'lockedUntil' | 'lastLoginAt' | 'totpSecretEnc' | 'totpEnabled' | 'tenantId'> & { tenantId?: number | null }): Promise<User>;
  updateUser(id: number, patch: Partial<Pick<User, 'failedLogins' | 'lockedUntil' | 'lastLoginAt' | 'totpSecretEnc' | 'totpEnabled' | 'isActive' | 'passwordHash' | 'role' | 'displayName'>>): Promise<User>;

  createSession(s: Session): Promise<void>;
  session(tokenHash: string): Promise<Session | null>;
  updateSession(tokenHash: string, patch: Partial<Pick<Session, 'lastSeenAt' | 'mfaPassed'>>): Promise<void>;
  deleteSession(tokenHash: string): Promise<void>;
  deleteUserSessions(userId: number): Promise<void>;
  // Housekeeping: expired sessions and idempotency keys older than 24 h.
  purgeExpired(nowIso: string): Promise<void>;

  adminArticles(o: AdminListOptions): Promise<Article[]>;
  adminArticle(id: number): Promise<Article | null>;
  createArticle(authorId: number, primaryTenantId: number, slug: string, d: ArticleDraft, nowIso: string): Promise<Article>;
  updateArticle(id: number, patch: Partial<ArticleDraft & { slug: string; status: ArticleStatus }>, nowIso: string): Promise<Article>;
  // Atomic: status, published_at, first_published_at, primary tenant, article_tenants, publish_log.
  publishArticle(id: number, tenantIds: number[], primaryTenantId: number, userId: number, nowIso: string): Promise<Article>;
  setArticleTenants(id: number, tenantIds: number[], userId: number, nowIso: string): Promise<Article>;
  unpublishArticle(id: number, userId: number, nowIso: string): Promise<Article>;

  tags(): Promise<Tag[]>;
  ensureTags(names: string[]): Promise<Tag[]>;

  idempotency(userId: number, keyHash: string): Promise<{ status: number; body: unknown } | null>;
  saveIdempotency(userId: number, keyHash: string, status: number, body: unknown): Promise<void>;

  setAdSlots(tenantId: number, slots: AdSlots): Promise<void>;
  adsTxt(tenantId: number): Promise<string | null>;
  setAdsTxt(tenantId: number, text: string | null): Promise<void>;
  banners(tenantId: number): Promise<Banner[]>;
  banner(id: number): Promise<Banner | null>;
  saveBanner(b: Omit<Banner, 'id' | 'clicks'> & { id?: number }): Promise<Banner>;

  redirects(tenantId: number): Promise<Redirect[]>;
  saveRedirect(r: Redirect): Promise<void>;
  deleteRedirect(tenantId: number, legacyPath: string): Promise<boolean>;

  recordMedia(m: { objectKey: string; mimeType: string; byteSize: number | null; uploadedBy: number; sha256: string | null }): Promise<void>;
  mediaBySha256(sha256: string): Promise<MediaAsset | null>;
  listMedia(o: { mimePrefix: string; limit: number; beforeId?: number }): Promise<MediaAsset[]>;
}

export type Store = Repository & AdminRepository;

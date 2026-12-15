// Business rules of the News Center, shared by the API routes and the admin pages.
// Storage is dumb (memory or MySQL); every rule lives here so both backends behave identically.
import { ApiError } from '../api';
import { cleanArticleHtml } from '../sanitize';
import { legacySlug } from '../seed/build';
import { invalidateCache, repo } from '../repo';
import { purgeUrls } from '../cdn';
import { articlePath, categoryPath, reelPath } from '../url-contract';
import { AdValidationError, canManageAds, validateAdSlots as validateSlotConfig, validateAdsTxt, validateCreative } from '../ads';
import type { AdSlots, Article, ArticleDraft, Banner, Redirect, Store, User } from '../types';

const now = () => new Date().toISOString();
const bad = (detail: string) => new ApiError(422, 'validation', 'Data tidak valid', detail);
const isEditor = (u: User) => u.role === 'admin' || u.role === 'redaktur';

export type DraftInput = Partial<ArticleDraft> & { tags?: string[]; slug?: string; primaryTenant?: string; status?: 'review' };

async function tenantIdsFromCodes(store: Store, codes: unknown): Promise<number[]> {
  if (!Array.isArray(codes) || !codes.length) throw bad('tenants wajib berisi minimal satu kode domain');
  const all = await store.tenants();
  return codes.map((c) => {
    const t = all.find((x) => x.code === c);
    if (!t) throw bad(`domain tidak dikenal: ${String(c)}`);
    return t.id;
  });
}

async function validateDraft(store: Store, d: DraftInput, partial: boolean) {
  const out: Partial<ArticleDraft> = {};
  if (d.title !== undefined || !partial) {
    const title = String(d.title ?? '').trim();
    if (title.length < 5 || title.length > 512) throw bad('judul 5-512 karakter');
    out.title = title;
  }
  if (d.excerpt !== undefined) {
    if (String(d.excerpt).length > 1000) throw bad('ringkasan maksimal 1000 karakter');
    out.excerpt = String(d.excerpt).trim();
  }
  if (d.bodyHtml !== undefined) {
    if (String(d.bodyHtml).length > 1_000_000) throw bad('isi maksimal 1 MB');
    out.bodyHtml = cleanArticleHtml(String(d.bodyHtml));
  }
  if (d.categoryId !== undefined || !partial) {
    if (!(await store.category(Number(d.categoryId)))) throw bad('kategori tidak dikenal');
    out.categoryId = Number(d.categoryId);
  }
  if (d.extraCategoryIds !== undefined) {
    const cats = await store.categories();
    for (const c of d.extraCategoryIds) if (!cats.some((x) => x.id === c)) throw bad(`kategori tambahan tidak dikenal: ${c}`);
    out.extraCategoryIds = [...new Set(d.extraCategoryIds.map(Number))];
  }
  if (d.kind !== undefined) {
    if (d.kind !== 'news' && d.kind !== 'reel') throw bad('kind harus news atau reel');
    out.kind = d.kind;
  }
  for (const k of ['videoObjectKey', 'coverObjectKey'] as const) {
    if (d[k] !== undefined) {
      const v = d[k];
      if (v !== null && !/^[A-Za-z0-9!_.*'()=\- /]{1,512}$/.test(String(v))) throw bad(`${k} tidak valid`);
      out[k] = v ?? null;
    }
  }
  if (d.aiAssisted !== undefined) out.aiAssisted = Boolean(d.aiAssisted);
  if (d.tags !== undefined) {
    const names = [...new Set(d.tags.map((t) => String(t).trim()).filter(Boolean))];
    if (names.length > 10) throw bad('maksimal 10 tag');
    out.tagIds = (await store.ensureTags(names)).map((t) => t.id);
  }
  return out;
}

// Public URLs affected by a change on the given tenants, for CDN purge.
async function affectedUrls(store: Store, a: Article, tenantIds: number[]) {
  const tenants = (await store.tenants()).filter((t) => tenantIds.includes(t.id));
  const cat = await store.category(a.categoryId);
  const paths = ['/', '/post', articlePath(a), ...(a.kind === 'reel' ? [reelPath(a)] : []), ...(cat ? [categoryPath(cat)] : [])];
  return tenants.flatMap((t) => paths.map((p) => `https://${t.hostname}${p}`));
}

async function afterChange(store: Store, a: Article, tenantIds: number[]) {
  await invalidateCache(tenantIds);
  await purgeUrls(await affectedUrls(store, a, tenantIds));
}

export async function createDraft(user: User, input: DraftInput): Promise<Article> {
  const store = repo();
  const v = await validateDraft(store, input, false);
  const primary = input.primaryTenant ? (await tenantIdsFromCodes(store, [input.primaryTenant]))[0] : 1;
  const draft: ArticleDraft = {
    title: v.title!, excerpt: v.excerpt ?? '', bodyHtml: v.bodyHtml ?? '', categoryId: v.categoryId!, kind: v.kind ?? 'news',
    videoObjectKey: v.videoObjectKey ?? null, coverObjectKey: v.coverObjectKey ?? null, aiAssisted: v.aiAssisted ?? false,
    extraCategoryIds: v.extraCategoryIds ?? [], tagIds: v.tagIds ?? [],
  };
  return store.createArticle(user.id, primary, legacySlug(draft.title), draft, now());
}

export async function getForEdit(user: User, id: number): Promise<Article> {
  const a = await repo().adminArticle(id);
  if (!a || (!isEditor(user) && a.authorId !== user.id)) throw new ApiError(404, 'not-found', 'Artikel tidak ditemukan');
  return a;
}

export async function updateDraft(user: User, id: number, input: DraftInput): Promise<Article> {
  const store = repo();
  const a = await getForEdit(user, id);
  if (!isEditor(user) && !['draft', 'review'].includes(a.status)) {
    throw new ApiError(403, 'forbidden', 'Wartawan hanya dapat mengubah draf miliknya');
  }
  const v = await validateDraft(store, input, true);
  const patch: Partial<ArticleDraft & { slug: string; status: Article['status'] }> = { ...v };
  // BR-02: once published, the URL is indexed and the slug never changes.
  if (input.slug !== undefined && input.slug !== a.slug) {
    if (a.firstPublishedAt) throw new ApiError(409, 'slug-frozen', 'Slug artikel terbit tidak bisa diubah', `Artikel ${id} sudah terbit; URL-nya sudah terindeks (BR-02).`);
    if (!/^[A-Za-z0-9-]{1,512}$/.test(input.slug)) throw bad('slug hanya huruf, angka, dan tanda hubung');
    patch.slug = input.slug;
  } else if (v.title && !a.firstPublishedAt) {
    patch.slug = legacySlug(v.title);
  }
  if (input.status !== undefined) {
    if (input.status !== 'review' || a.status !== 'draft') throw bad('status hanya bisa diubah dari draft ke review lewat endpoint ini');
    patch.status = 'review';
  }
  const updated = await store.updateArticle(id, patch, now());
  if (updated.status === 'published') await afterChange(store, updated, updated.tenantIds);
  return updated;
}

export async function publish(user: User, id: number, body: { tenants?: unknown; primary?: unknown }): Promise<Article> {
  if (!isEditor(user)) throw new ApiError(403, 'forbidden', 'Hanya redaktur atau admin yang dapat menerbitkan');
  const store = repo();
  const a = await getForEdit(user, id);
  const tenantIds = await tenantIdsFromCodes(store, body.tenants);
  const primary = body.primary === undefined ? tenantIds[0] : (await tenantIdsFromCodes(store, [body.primary]))[0];
  if (!tenantIds.includes(primary)) throw new ApiError(409, 'primary-required', 'Domain primer harus termasuk domain tampil');
  if (a.firstPublishedAt && primary !== a.primaryTenantId) {
    throw new ApiError(409, 'primary-frozen', 'Domain primer artikel terbit tidak bisa dipindah', 'Canonical URL sudah terindeks (BR-02).');
  }
  if (a.kind === 'reel' && !a.videoObjectKey) throw bad('reels wajib memiliki video');
  if (!a.bodyHtml.trim() && a.kind === 'news') throw bad('isi artikel kosong');
  const out = await store.publishArticle(id, tenantIds, primary, user.id, now());
  await afterChange(store, out, [...new Set([...a.tenantIds, ...tenantIds])]);
  return out;
}

export async function setTenants(user: User, id: number, body: { tenants?: unknown }): Promise<Article> {
  if (!isEditor(user)) throw new ApiError(403, 'forbidden', 'Hanya redaktur atau admin');
  const store = repo();
  const a = await getForEdit(user, id);
  if (a.status !== 'published') throw new ApiError(409, 'not-published', 'Artikel belum terbit; gunakan endpoint publish');
  const tenantIds = await tenantIdsFromCodes(store, body.tenants);
  if (!tenantIds.includes(a.primaryTenantId)) throw new ApiError(409, 'primary-required', 'Domain primer tidak boleh dilepas');
  const out = await store.setArticleTenants(id, tenantIds, user.id, now());
  await afterChange(store, out, [...new Set([...a.tenantIds, ...tenantIds])]);
  return out;
}

export async function unpublish(user: User, id: number): Promise<Article> {
  if (!isEditor(user)) throw new ApiError(403, 'forbidden', 'Hanya redaktur atau admin');
  const store = repo();
  const a = await getForEdit(user, id);
  if (a.status !== 'published') throw new ApiError(409, 'not-published', 'Artikel tidak dalam status terbit');
  const out = await store.unpublishArticle(id, user.id, now());
  await afterChange(store, out, a.tenantIds);
  return out;
}

// ---- ads (each domain has its own placements, banners and ads.txt; lib/ads.ts) ----

function adRule<T>(fn: () => T): T {
  try { return fn(); } catch (e) {
    if (e instanceof AdValidationError) throw bad(e.message);
    throw e;
  }
}

export const validateAdSlots = (input: unknown): AdSlots => adRule(() => validateSlotConfig(input));

// Ad staff scoped to one domain (users.tenant_id) may not touch another domain's ads.
export function assertAdAccess(user: User, tenantId: number) {
  if (!canManageAds(user, tenantId)) throw new ApiError(403, 'forbidden-tenant', 'Tidak berwenang untuk domain ini', 'Akun ini hanya mengelola iklan domainnya sendiri');
}

export async function saveAdSlots(tenantId: number, input: unknown) {
  const slots = validateAdSlots(input);
  await repo().setAdSlots(tenantId, slots);
  await invalidateCache([tenantId]);
  return slots;
}

export async function saveAdsTxt(tenantId: number, input: unknown) {
  const text = adRule(() => validateAdsTxt(input));
  await repo().setAdsTxt(tenantId, text);
  return text;
}

export async function saveBanner(tenantId: number, input: Partial<Banner>, id?: number): Promise<Banner> {
  const store = repo();
  const slots = await store.adSlots(tenantId);
  const existing = id !== undefined ? await store.banner(id) : null;
  if (id !== undefined && (!existing || existing.tenantId !== tenantId)) throw new ApiError(404, 'not-found', 'Banner tidak ditemukan');
  const b = { ...existing, ...input };
  if (!b.slotCode || !slots[b.slotCode]) throw bad(`posisi iklan tidak aktif di domain ini: ${b.slotCode}`);
  const title = String(b.title ?? '').trim();
  if (title.length < 2 || title.length > 160) throw bad('judul banner 2-160 karakter');
  const creative = {
    kind: b.kind ?? 'image', adsenseClient: b.adsenseClient || null, adsenseSlot: b.adsenseSlot || null,
    imageObjectKey: b.imageObjectKey ?? null, targetUrl: b.targetUrl || null,
  };
  adRule(() => validateCreative(creative));
  if (b.startsAt && b.endsAt && Date.parse(b.startsAt) >= Date.parse(b.endsAt)) throw bad('tanggal mulai harus sebelum tanggal selesai');
  const saved = await store.saveBanner({
    id, tenantId, slotCode: b.slotCode, title, ...creative,
    startsAt: b.startsAt ?? null, endsAt: b.endsAt ?? null, isActive: b.isActive ?? true,
  });
  await invalidateCache([tenantId]);
  return saved;
}

// ---- redirects (legacy_url_lookup) ----

export async function addRedirect(r: Redirect) {
  const store = repo();
  if (!r.legacyPath.startsWith('/') || !r.targetPath.startsWith('/') || r.legacyPath.startsWith('//') || r.targetPath.startsWith('//')) {
    throw bad('path harus diawali satu "/" (path relatif pada domain yang sama)');
  }
  if (r.legacyPath === r.targetPath) throw new ApiError(409, 'redirect-loop', 'Redirect ke dirinya sendiri');
  const existing = await store.redirects(r.tenantId);
  // BR-01: exactly one hop. Reject anything that would create a chain in either direction.
  if (existing.some((x) => x.legacyPath === r.targetPath)) {
    throw new ApiError(409, 'redirect-chain', 'Target adalah sumber redirect lain', 'Arahkan langsung ke tujuan akhirnya (BR-01: satu langkah).');
  }
  if (existing.some((x) => x.targetPath === r.legacyPath)) {
    throw new ApiError(409, 'redirect-chain', 'Sumber ini sudah menjadi target redirect lain', 'Ubah redirect lama agar langsung ke tujuan akhir (BR-01).');
  }
  await store.saveRedirect(r);
  await invalidateCache([r.tenantId]);
}

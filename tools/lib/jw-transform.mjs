// Pure transforms from the vendor CMS tables (jw_blog, jw_blog_category; dump received 15 Dec 2026)
// to the Lentera schema (db/schema.sql). No I/O here, so every rule is unit tested.
// Field meanings and the evidence behind each rule: docs/VENDOR-DUMP-AUDIT.md.

export const CDN_TOKEN = '<jw:cdn_url>';
export const SITE_TOKEN = '<jw:site_url>';
// Verified on live pages 15 Dec 2026: <jw:cdn_url>news/2603/x.jpg is served as
// https://cdn.lentera.co/c/newscenter/news/2603/x.jpg, <jw:site_url>upload/... as https://lenteratoday.com/upload/...
export const CDN_BASE = 'https://cdn.lentera.co/c/newscenter/';
export const SITE_BASE = 'https://lenteratoday.com/';
const CDN_KEY_PREFIX = 'c/newscenter/';

const CATEGORY_KIND = { 1: 'news', 2: 'page', 4: 'gallery', 5: 'updates', 6: 'testimonial', 7: 'shout' };
// blog_date / bloc_date placeholder the vendor CMS writes when no date was chosen.
const PLACEHOLDER_DATE = '2000-01-01 00:00:00';

export function resolveTokens(s) {
  if (s == null) return null;
  return s.split(CDN_TOKEN).join(CDN_BASE).split(SITE_TOKEN).join(SITE_BASE);
}

function safeDecode(s) {
  try { return decodeURIComponent(s); } catch { return s; }
}

// Object key in media storage for a legacy image reference, or null when the file does not live in
// the migrated buckets (empty value, or an old WordPress URL that the vendor server redirects).
// Keys are stored decoded ('cover 1 (139).jpg') because mediaUrl() encodes each segment once.
export function objectKeyFromLegacy(ref) {
  const v = (ref ?? '').trim();
  if (v.startsWith(CDN_TOKEN)) return CDN_KEY_PREFIX + safeDecode(v.slice(CDN_TOKEN.length));
  if (v.startsWith(SITE_TOKEN)) {
    const rest = safeDecode(v.slice(SITE_TOKEN.length));
    return rest.startsWith('upload/') ? rest : null;
  }
  for (const base of [CDN_BASE, CDN_BASE.replace('https:', 'http:')]) {
    if (v.startsWith(base)) return CDN_KEY_PREFIX + safeDecode(v.slice(base.length));
  }
  return null;
}

// Same rule as legacySlug() in apps/web/src/lib/seed/build.ts, which the News Center uses for new
// articles: punctuation is dropped without a separator ('6.653' -> '6653', "'Jatah Kekuasaan'" ->
// 'Jatah-Kekuasaan'), accents are stripped, whitespace becomes '-', hyphen runs collapse, case is kept.
// Applied to the raw stored title, as the vendor CMS does. Keep both implementations identical.
export function slugify(title) {
  return String(title ?? '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
}

// Some legacy titles carry markup (e.g. '<strong>Safari Ramadan ...</strong>'); the old site rendered it
// inside <h1>. Lentera titles are plain text, so tags are removed before decoding and slugging.
export const stripTags = (s) => String(s ?? '').replace(/<[^>]*>/g, '');

const ENTITIES = { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', nbsp: ' ' };
export function decodeEntities(s) {
  return String(s ?? '')
    .replace(/&(amp|quot|apos|lt|gt|nbsp);/g, (_, n) => ENTITIES[n])
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)));
}

// blog_category_id holds one or more ids separated by ';' (e.g. '9; 13; 40'). First id is primary.
export function parseCategoryIds(raw) {
  const out = [];
  for (const part of String(raw ?? '').split(/[;,]/)) {
    const n = Number(part.trim());
    if (part.trim() !== '' && Number.isInteger(n) && n > 0 && !out.includes(n)) out.push(n);
  }
  return out;
}

// 'Transmigrasi|#2a3d4e' -> name 'Transmigrasi', color '#2a3d4e'.
export function splitTitleColor(title) {
  const m = /^(.*?)\|(#[0-9a-fA-F]{6})$/.exec(String(title ?? '').trim());
  return m ? { name: m[1].trim(), color: m[2].toLowerCase() } : { name: String(title ?? '').trim(), color: null };
}

const nullIfBlank = (s) => (s == null || String(s).trim() === '' ? null : String(s).trim());
const realDate = (d) => (d && d !== PLACEHOLDER_DATE && !d.startsWith('0000') ? d : null);

// The vendor stores wall-clock time; the Lentera schema stores UTC (docs/CODE_STYLE.md).
// 'YYYY-MM-DD HH:MM:SS' at UTC+offsetMinutes -> same format in UTC.
export function toUtc(d, offsetMinutes) {
  if (!d) return d;
  const t = Date.parse(`${d.replace(' ', 'T')}Z`) - offsetMinutes * 60_000;
  return Number.isNaN(t) ? d : new Date(t).toISOString().slice(0, 19).replace('T', ' ');
}

// 1,175 of 1,690 legacy blog_url values are a broken HTML fragment left by the WordPress import:
// '<jw:cdn_url>x.pdf"><jw:cdn_url>x.pdf'. The first URL (up to the first quote) is the attachment.
export function attachmentFromLegacy(v) {
  const first = String(v ?? '').split('"')[0].trim();
  return first ? resolveTokens(first) : null;
}

export function categoryFromRow(r) {
  const { name, color } = splitTitleColor(r.bloc_title);
  return {
    id: r.id,
    name,
    slug: slugify(name).replace(/^-$/, '') || `kategori-${r.id}`,
    parent_id: r.bloc_parent_id > 0 ? r.bloc_parent_id : null,
    kind: CATEGORY_KIND[r.bloc_type] ?? 'news',
    menu_order: r.bloc_shortcut ?? 0,
    color,
    image_url: nullIfBlank(resolveTokens(r.bloc_image)),
    description: nullIfBlank(r.bloc_content),
    is_active: r.bloc_status === 2,
  };
}

// Root news section of the legacy menu (jw_blog_category 2 'News'). The Lentera schema and every page
// require a category, so the 14 legacy rows with an empty blog_category_id get this one, flagged in legacy_extra.
export const FALLBACK_CATEGORY_ID = 2;

// knownCategoryIds: ids present in jw_blog_category. Unknown ids are dropped and reported.
// offsetMinutes: UTC offset of the vendor's stored times (default WIB, to be confirmed by the vendor).
export function articleFromRow(r, knownCategoryIds, tenantId, offsetMinutes = 420) {
  const ids = parseCategoryIds(r.blog_category_id);
  const found = ids.filter((id) => knownCategoryIds.has(id));
  const fallback = !found.length && knownCategoryIds.has(FALLBACK_CATEGORY_ID);
  const known = fallback ? [FALLBACK_CATEGORY_ID] : found;
  const published = r.blog_status === 2;
  const date = toUtc(realDate(r.blog_date) ?? realDate(r.cdate) ?? r.blog_date, offsetMinutes);
  const coverRaw = nullIfBlank(r.blog_image);
  const coverKey = objectKeyFromLegacy(coverRaw);
  return {
    article: {
      id: r.id,
      primary_tenant_id: tenantId,
      category_id: known[0] ?? null,
      title: decodeEntities(stripTags(r.blog_title)).trim(),
      slug: slugify(stripTags(r.blog_title)).replace(/^-$/, '') || String(r.id),
      excerpt: nullIfBlank(decodeEntities(r.meta_description ?? '')),
      body_html: resolveTokens(r.blog_content) ?? '',
      cover_object_key: coverKey,
      status: published ? 'published' : 'draft',
      published_at: date,
      first_published_at: published ? date : null,
      updated_at: toUtc(realDate(r.mdate), offsetMinutes) ?? date,
      import_source: 'vendor_dump',
      is_featured: r.blog_featured === 1,
      attachment_url: attachmentFromLegacy(r.blog_url),
      meta_title: nullIfBlank(r.meta_title),
      meta_description: nullIfBlank(r.meta_description),
      meta_keyword: nullIfBlank(r.meta_keyword),
      legacy_shift_id: r.blog_shift_id > 0 ? r.blog_shift_id : null,
      legacy_author_id: r.cby > 0 ? r.cby : null,
      legacy_extra: {
        blog_parent_id: r.blog_parent_id,
        blog_category_id: r.blog_category_id,
        blog_shortcut: r.blog_shortcut,
        blog_like: r.blog_like,
        blog_date: r.blog_date,
        blog_date_end: r.blog_date_end,
        blog_calendar_type: r.blog_calendar_type,
        blog_html_template_id: r.blog_html_template_id,
        cover_unmigrated: coverRaw && !coverKey ? coverRaw : undefined,
        category_fallback: fallback || undefined,
        cdate: r.cdate,
        mby: r.mby,
        mdate: r.mdate,
      },
    },
    extraCategoryIds: known.slice(1),
    unknownCategoryIds: ids.filter((id) => !knownCategoryIds.has(id)),
    views: r.blog_counter ?? 0,
  };
}

// MySQL string literal for the default sql_mode (backslash escapes on).
export function sqlValue(v) {
  if (v === null || v === undefined) return 'NULL';
  if (typeof v === 'boolean') return v ? '1' : '0';
  if (typeof v === 'number') return Number.isFinite(v) ? String(v) : 'NULL';
  if (typeof v === 'object') return sqlValue(JSON.stringify(v));
  return `'${String(v).replace(/[\\'\0\n\r\x1a]/g, (c) => ({ '\\': '\\\\', "'": "\\'", '\0': '\\0', '\n': '\\n', '\r': '\\r', '\x1a': '\\Z' })[c])}'`;
}

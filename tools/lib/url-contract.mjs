// Executable URL contract (BR-01, BR-02). Port this logic 1:1 into the application router.
// Legacy patterns observed on lenteratoday.com (25 Sep 2026):
//   /                               home
//   /post                           article index
//   /post/item/{id}/{slug}          article (slug is cosmetic, id is the key)
//   /category/{id}/{Name}           category
//   /post/{id}/{Name}               static page or section
//   /reels/{id}/{slug}?videoId={id} video article; same id space as /post/item (both answer 200 today)
// Any other path falls through to legacy_url_lookup, then 404.

const ARTICLE = /^\/post\/item\/(\d+)(?:\/([^/]*))?\/?$/;
const CATEGORY = /^\/category\/(\d+)(?:\/([^/]*))?\/?$/;
const PAGE = /^\/post\/(\d+)(?:\/([^/]*))?\/?$/;
const REEL = /^\/reels\/(\d+)(?:\/([^/]*))?\/?$/;

export function parseLegacyPath(pathname) {
  if (pathname === '/') return { kind: 'home' };
  if (pathname === '/post' || pathname === '/post/') return { kind: 'post-index' };
  let m = ARTICLE.exec(pathname);
  if (m) return { kind: 'article', id: Number(m[1]), slug: m[2] ?? null };
  m = CATEGORY.exec(pathname);
  if (m) return { kind: 'category', id: Number(m[1]), slug: m[2] ?? null };
  m = PAGE.exec(pathname);
  if (m) return { kind: 'page', id: Number(m[1]), slug: m[2] ?? null };
  m = REEL.exec(pathname);
  if (m) return { kind: 'reel', id: Number(m[1]), slug: m[2] ?? null };
  return { kind: 'unknown' };
}

// lookup: { article(id), category(id), page(id), reel(id) } each returning { canonicalPath } or null,
//         (reel(id) returns null unless the article is a video),
//         legacyUrl(path) returning a target path or null.
// All lookups are scoped to the requesting tenant: article(id) must return null when the article
// has no article_tenants row for that host.
// Returns { status: 200 } | { status: 301, location } | { status: 404 }.
export function resolve(pathname, lookup) {
  const parsed = parseLegacyPath(pathname);
  if (parsed.kind === 'home') return { status: 200 };
  if (parsed.kind === 'post-index') {
    return pathname === '/post' ? { status: 200 } : { status: 301, location: '/post' };
  }
  if (parsed.kind !== 'unknown') {
    const record = lookup[parsed.kind](parsed.id);
    if (record) {
      return pathname === record.canonicalPath
        ? { status: 200 }
        : { status: 301, location: record.canonicalPath };
    }
  }
  const target = lookup.legacyUrl(pathname);
  if (target && target !== pathname) return { status: 301, location: target };
  return { status: 404 };
}

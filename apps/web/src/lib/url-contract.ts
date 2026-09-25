// TypeScript port of tools/lib/url-contract.mjs (BR-01, BR-02). Behaviour must stay identical;
// src/lib/url-contract.test.ts runs both implementations over the same cases.

export type Parsed =
  | { kind: 'home' }
  | { kind: 'post-index' }
  | { kind: 'article' | 'category' | 'page' | 'reel'; id: number; slug: string | null }
  | { kind: 'unknown' };

export type Decision = { status: 200 } | { status: 301; location: string } | { status: 404 };

export type Lookup = {
  article(id: number): Promise<{ canonicalPath: string } | null> | { canonicalPath: string } | null;
  category(id: number): Promise<{ canonicalPath: string } | null> | { canonicalPath: string } | null;
  page(id: number): Promise<{ canonicalPath: string } | null> | { canonicalPath: string } | null;
  reel(id: number): Promise<{ canonicalPath: string } | null> | { canonicalPath: string } | null;
  legacyUrl(path: string): Promise<string | null> | string | null;
};

const ARTICLE = /^\/post\/item\/(\d+)(?:\/([^/]*))?\/?$/;
const CATEGORY = /^\/category\/(\d+)(?:\/([^/]*))?\/?$/;
const PAGE = /^\/post\/(\d+)(?:\/([^/]*))?\/?$/;
const REEL = /^\/reels\/(\d+)(?:\/([^/]*))?\/?$/;

export function parseLegacyPath(pathname: string): Parsed {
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

export async function resolve(pathname: string, lookup: Lookup): Promise<Decision> {
  const parsed = parseLegacyPath(pathname);
  if (parsed.kind === 'home') return { status: 200 };
  if (parsed.kind === 'post-index') {
    return pathname === '/post' ? { status: 200 } : { status: 301, location: '/post' };
  }
  if (parsed.kind !== 'unknown') {
    const record = await lookup[parsed.kind](parsed.id);
    if (record) {
      return pathname === record.canonicalPath
        ? { status: 200 }
        : { status: 301, location: record.canonicalPath };
    }
  }
  const target = await lookup.legacyUrl(pathname);
  if (target && target !== pathname) return { status: 301, location: target };
  return { status: 404 };
}

export const articlePath = (a: { id: number; slug: string }) => `/post/item/${a.id}/${a.slug}`;
export const categoryPath = (c: { id: number; slug: string }) => `/category/${c.id}/${c.slug}`;
export const pagePath = (p: { id: number; slug: string }) => `/post/${p.id}/${p.slug}`;
export const reelPath = (a: { id: number; slug: string }) => `/reels/${a.id}/${a.slug}`;

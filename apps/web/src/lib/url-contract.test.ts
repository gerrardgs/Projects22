import { describe, expect, it } from 'vitest';
import * as reference from '../../../../tools/lib/url-contract.mjs';
import { parseLegacyPath, resolve, type Lookup } from './url-contract';

const ARTICLES: Record<number, string> = { 238024: '/post/item/238024/Keracunan-MBG-Wajib-ke-Pengadilan' };
const lookup: Lookup = {
  article: (id) => (ARTICLES[id] ? { canonicalPath: ARTICLES[id] } : null),
  category: (id) => (id === 29 ? { canonicalPath: '/category/29/Headline' } : null),
  page: (id) => (id === 86 ? { canonicalPath: '/post/86/Iklan' } : null),
  reel: (id) => (id === 232475 ? { canonicalPath: '/reels/232475/Video' } : null),
  legacyUrl: (p) => (p === '/lama.html' ? ARTICLES[238024] : null),
};

const CASES = [
  '/', '/post', '/post/', ARTICLES[238024], `${ARTICLES[238024]}/`, '/post/item/238024', '/post/item/238024/x',
  '/post/item/238024/keracunan-mbg-wajib-ke-pengadilan', '/post/item/1/x', '/category/29/Headline', '/category/29/headline',
  '/category/29', '/category/99/X', '/post/86/Iklan', '/post/86/iklan', '/lama.html', '/tidak-ada', '/post/item/abc/x',
  '/reels/232475/Video', '/reels/232475/x', '/reels/232475', '/reels/238024/x', '/category/37/News-EPaper',
];

describe('url contract parity with tools/lib/url-contract.mjs', () => {
  it.each(CASES)('%s', async (path) => {
    expect(parseLegacyPath(path)).toEqual(reference.parseLegacyPath(path));
    expect(await resolve(path, lookup)).toEqual(reference.resolve(path, lookup));
  });
});

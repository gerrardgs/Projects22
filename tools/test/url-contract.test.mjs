import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseLegacyPath, resolve } from '../lib/url-contract.mjs';

const ARTICLES = { 238024: '/post/item/238024/Keracunan-MBG-Wajib-ke-Pengadilan' };
const CATEGORIES = { 29: '/category/29/Headline' };
const PAGES = { 86: '/post/86/Iklan' };
const LEGACY = { '/berita/lama.html': '/post/item/238024/Keracunan-MBG-Wajib-ke-Pengadilan' };
const REELS = { 232475: '/reels/232475/Diduga-Overheat-Mobil-Listrik-Hyundai-Kona-Terbakar-di-Gresik' };

const lookup = {
  article: (id) => (ARTICLES[id] ? { canonicalPath: ARTICLES[id] } : null),
  category: (id) => (CATEGORIES[id] ? { canonicalPath: CATEGORIES[id] } : null),
  page: (id) => (PAGES[id] ? { canonicalPath: PAGES[id] } : null),
  reel: (id) => (REELS[id] ? { canonicalPath: REELS[id] } : null),
  legacyUrl: (p) => LEGACY[p] ?? null,
};

test('parses the observed legacy patterns', () => {
  assert.deepEqual(parseLegacyPath('/post/item/10/Peran-Besar-Tuhan'), { kind: 'article', id: 10, slug: 'Peran-Besar-Tuhan' });
  assert.deepEqual(parseLegacyPath('/post/item/10'), { kind: 'article', id: 10, slug: null });
  assert.deepEqual(parseLegacyPath('/category/37/EPaper'), { kind: 'category', id: 37, slug: 'EPaper' });
  assert.deepEqual(parseLegacyPath('/post/86/Iklan'), { kind: 'page', id: 86, slug: 'Iklan' });
  assert.equal(parseLegacyPath('/').kind, 'home');
  assert.equal(parseLegacyPath('/post').kind, 'post-index');
  assert.equal(parseLegacyPath('/wp-admin').kind, 'unknown');
});

test('canonical article path answers 200', () => {
  assert.deepEqual(resolve(ARTICLES[238024], lookup), { status: 200 });
});

test('wrong, missing, or trailing-slash slug answers one 301 to canonical', () => {
  const expected = { status: 301, location: ARTICLES[238024] };
  assert.deepEqual(resolve('/post/item/238024/slug-salah', lookup), expected);
  assert.deepEqual(resolve('/post/item/238024', lookup), expected);
  assert.deepEqual(resolve(ARTICLES[238024] + '/', lookup), expected);
  assert.deepEqual(resolve('/post/item/238024/keracunan-mbg-wajib-ke-pengadilan', lookup), expected);
});

test('category and page follow the same id-first rule', () => {
  assert.deepEqual(resolve('/category/29/Headline', lookup), { status: 200 });
  assert.deepEqual(resolve('/category/29/headline', lookup), { status: 301, location: '/category/29/Headline' });
  assert.deepEqual(resolve('/post/86/Iklan', lookup), { status: 200 });
});

test('unknown id and unknown path fall back to legacy lookup, then 404', () => {
  assert.deepEqual(resolve('/berita/lama.html', lookup), { status: 301, location: ARTICLES[238024] });
  assert.deepEqual(resolve('/post/item/999999999/x', lookup), { status: 404 });
  assert.deepEqual(resolve('/tidak-ada', lookup), { status: 404 });
});

test('post index trailing slash normalises', () => {
  assert.deepEqual(resolve('/post/', lookup), { status: 301, location: '/post' });
});

test('reels keep their own canonical path, observed on lenteratoday.com', () => {
  assert.deepEqual(parseLegacyPath('/reels/232475/x'), { kind: 'reel', id: 232475, slug: 'x' });
  assert.deepEqual(resolve(REELS[232475], lookup), { status: 200 });
  assert.deepEqual(resolve('/reels/232475/x', lookup), { status: 301, location: REELS[232475] });
  assert.deepEqual(resolve('/reels/238024/Keracunan-MBG-Wajib-ke-Pengadilan', lookup), { status: 404 });
});

// Transform rules for the vendor tables. Expected values come from the vendor dump (15 Dec 2026)
// and from live pages checked the same day (docs/VENDOR-DUMP-AUDIT.md).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  articleFromRow, attachmentFromLegacy, categoryFromRow, decodeEntities, toUtc, objectKeyFromLegacy, parseCategoryIds, resolveTokens, slugify,
  splitTitleColor, sqlValue,
} from '../lib/jw-transform.mjs';

test('slug matches live URLs observed on lenteratoday.com', () => {
  assert.equal(slugify("Gerindra Sebut Pertemuan Lanjutan Jokowi-Prabowo Tak Membahas 'Jatah Kekuasaan'"),
    'Gerindra-Sebut-Pertemuan-Lanjutan-Jokowi-Prabowo-Tak-Membahas-Jatah-Kekuasaan');
  assert.equal(slugify('Kabur saat Ditangkap, Polisi Tembak Pencuri Spesialis Rumah Kosong di Tanjungpinang'),
    'Kabur-saat-Ditangkap-Polisi-Tembak-Pencuri-Spesialis-Rumah-Kosong-di-Tanjungpinang');
  assert.equal(slugify('Pertemuan Lanjutan Jokowi-Prabowo Akan Membahas Deal-Deal Politik'),
    'Pertemuan-Lanjutan-Jokowi-Prabowo-Akan-Membahas-Deal-Deal-Politik');
  assert.equal(slugify('Peran Besar Tuhan…'), 'Peran-Besar-Tuhan');
});

test('slug rule edge cases (rule, not yet confirmed against live pages)', () => {
  assert.equal(slugify('Kerahkan 6.653 Personel (Koran Rabu, 24 Juni 2026)'), 'Kerahkan-6653-Personel-Koran-Rabu-24-Juni-2026');
  assert.equal(slugify('Ote-Ote Porong: Camilan'), 'Ote-Ote-Porong-Camilan');
  assert.equal(slugify('Ban Jelačić Square: Simbol Zagreb'), 'Ban-Jelacic-Square-Simbol-Zagreb');
  assert.equal(slugify('  -- '), '-');
});

test('jw tokens resolve to the hosts the live site serves', () => {
  assert.equal(resolveTokens('<img src="<jw:cdn_url>news/2603/a.jpg">'), '<img src="https://cdn.lentera.co/c/newscenter/news/2603/a.jpg">');
  assert.equal(resolveTokens('<jw:site_url>upload/Epaper/05032026.pdf'), 'https://lenteratoday.com/upload/Epaper/05032026.pdf');
  assert.equal(resolveTokens(null), null);
});

test('cover references become decoded object keys; foreign URLs are not migrated', () => {
  assert.equal(objectKeyFromLegacy('<jw:cdn_url>news/2603/ffYuuOtfk98ewsi88xfpev6RxsworWjK1YQ=.jpg'),
    'c/newscenter/news/2603/ffYuuOtfk98ewsi88xfpev6RxsworWjK1YQ=.jpg');
  assert.equal(objectKeyFromLegacy('<jw:site_url>upload/Epaper/cover%201%20(139).jpg'), 'upload/Epaper/cover 1 (139).jpg');
  assert.equal(objectKeyFromLegacy('https://cdn.lentera.co/c/newscenter/news/2609/x.jpg'), 'c/newscenter/news/2609/x.jpg');
  assert.equal(objectKeyFromLegacy('http://lenteratoday.com/wp-content/uploads/2023/04/kpk.jpg'), null);
  assert.equal(objectKeyFromLegacy('<jw:site_url>index.php'), null);
  assert.equal(objectKeyFromLegacy('<jw:site_url>upload/bad%E0%A4%A.jpg'), 'upload/bad%E0%A4%A.jpg');
  assert.equal(objectKeyFromLegacy(''), null);
});

test('category ids: semicolon list, first is primary, duplicates and junk dropped', () => {
  assert.deepEqual(parseCategoryIds('9; 13; 40'), [9, 13, 40]);
  assert.deepEqual(parseCategoryIds('29;29; x; 0'), [29]);
  assert.deepEqual(parseCategoryIds(''), []);
});

test('category title carries an optional colour', () => {
  assert.deepEqual(splitTitleColor('Transmigrasi|#2a3d4e'), { name: 'Transmigrasi', color: '#2a3d4e' });
  assert.deepEqual(splitTitleColor('Pemerintahan'), { name: 'Pemerintahan', color: null });
});

test('entities in titles are decoded for display', () => {
  assert.equal(decodeEntities('Travel &amp; Pemakaian&nbsp;Masker &#8220;baru&#8221;'), 'Travel & Pemakaian Masker “baru”');
});

test('category row maps tree, kind, menu order and status', () => {
  const c = categoryFromRow({ id: 35, bloc_parent_id: 33, bloc_type: 1, bloc_title: 'Transmigrasi|#2a3d4e', bloc_image: null,
    bloc_content: '', bloc_shortcut: 1, bloc_status: 1 });
  assert.deepEqual(c, { id: 35, name: 'Transmigrasi', slug: 'Transmigrasi', parent_id: 33, kind: 'news', menu_order: 1,
    color: '#2a3d4e', image_url: null, description: null, is_active: false });
  assert.equal(categoryFromRow({ id: 1, bloc_parent_id: 0, bloc_type: 2, bloc_title: 'Page', bloc_status: 2 }).kind, 'page');
  assert.equal(categoryFromRow({ id: 80, bloc_parent_id: 0, bloc_type: 1, bloc_title: 'Human Interest',
    bloc_image: '<jw:site_url>upload/Human%20Interest.jpg', bloc_status: 2 }).image_url, 'https://lenteratoday.com/upload/Human%20Interest.jpg');
});

const row = {
  id: 230654, blog_shift_id: 43754, blog_parent_id: 0, blog_category_id: '9; 13; 99', blog_title: 'Gubernur Khofifah Pastikan Stok Aman',
  blog_image: '<jw:cdn_url>news/2603/ipDq1Hl_ty0vqGcY9J8Dz9nC6b7k.jpeg', blog_content: '<p><img src="<jw:cdn_url>news/2603/b.jpg"></p>',
  blog_url: '', blog_featured: 0, blog_shortcut: 0, blog_counter: 10, blog_like: 0, blog_date: '2026-03-09 09:28:08',
  blog_date_end: '2000-01-01 00:00:00', blog_calendar_type: 0, blog_html_template_id: 0, blog_status: 2, meta_title: null,
  meta_description: '', meta_keyword: null, cby: 15353, cdate: '2026-03-09 09:30:00', mby: 0, mdate: '2000-01-01 00:00:00',
};

test('article row keeps the legacy id, primary category, views and every legacy field', () => {
  const r = articleFromRow(row, new Set([9, 13]), 1);
  assert.equal(r.article.id, 230654);
  assert.equal(r.article.category_id, 9);
  assert.deepEqual(r.extraCategoryIds, [13]);
  assert.deepEqual(r.unknownCategoryIds, [99]);
  assert.equal(r.article.slug, 'Gubernur-Khofifah-Pastikan-Stok-Aman');
  assert.equal(r.article.cover_object_key, 'c/newscenter/news/2603/ipDq1Hl_ty0vqGcY9J8Dz9nC6b7k.jpeg');
  assert.equal(r.article.body_html, '<p><img src="https://cdn.lentera.co/c/newscenter/news/2603/b.jpg"></p>');
  assert.equal(r.article.status, 'published');
  assert.equal(r.article.published_at, '2026-03-09 02:28:08');
  assert.equal(r.article.first_published_at, '2026-03-09 02:28:08');
  assert.equal(r.article.updated_at, '2026-03-09 02:28:08');
  assert.equal(r.article.legacy_shift_id, 43754);
  assert.equal(r.article.legacy_author_id, 15353);
  assert.equal(r.article.attachment_url, null);
  assert.equal(r.views, 10);
});

test('draft and placeholder dates: draft keeps no first_published_at, placeholder date falls back to cdate', () => {
  const r = articleFromRow({ ...row, blog_status: 1, blog_date: '2000-01-01 00:00:00' }, new Set([9]), 1);
  assert.equal(r.article.status, 'draft');
  assert.equal(r.article.first_published_at, null);
  assert.equal(r.article.published_at, '2026-03-09 02:30:00');
});

test('WordPress-era cover is kept in legacy_extra, not as an object key', () => {
  const r = articleFromRow({ ...row, blog_image: 'http://lenteratoday.com/wp-content/uploads/2023/04/kpk.jpg' }, new Set([9]), 1);
  assert.equal(r.article.cover_object_key, null);
  assert.equal(r.article.legacy_extra.cover_unmigrated, 'http://lenteratoday.com/wp-content/uploads/2023/04/kpk.jpg');
});

test('sqlValue escapes for the default sql_mode', () => {
  assert.equal(sqlValue("it's a\\b\n"), "'it\\'s a\\\\b\\n'");
  assert.equal(sqlValue(null), 'NULL');
  assert.equal(sqlValue(true), '1');
  assert.equal(sqlValue({ a: "x'" }), `'{"a":"x\\'"}'`);
});

test('vendor wall-clock time is converted to UTC', () => {
  assert.equal(toUtc('2026-03-09 05:00:00', 420), '2026-03-08 22:00:00');
  assert.equal(toUtc('2026-03-09 05:00:00', 0), '2026-03-09 05:00:00');
  assert.equal(toUtc(null, 420), null);
});

test('rows without any category get the legacy root News section, flagged for editors', () => {
  const r = articleFromRow({ ...row, blog_category_id: '' }, new Set([2, 9]), 1);
  assert.equal(r.article.category_id, 2);
  assert.equal(r.article.legacy_extra.category_fallback, true);
  assert.equal(articleFromRow(row, new Set([2, 9, 13]), 1).article.legacy_extra.category_fallback, undefined);
});

test('markup in a legacy title is removed from title and slug', () => {
  const r = articleFromRow({ ...row, blog_title: '<strong>Khofifah Ajak Alumni Unair Menjadi Game Changer</strong>' }, new Set([9]), 1);
  assert.equal(r.article.title, 'Khofifah Ajak Alumni Unair Menjadi Game Changer');
  assert.equal(r.article.slug, 'Khofifah-Ajak-Alumni-Unair-Menjadi-Game-Changer');
});

test('broken legacy attachment fragments keep only the first URL', () => {
  assert.equal(attachmentFromLegacy('<jw:cdn_url>lenteratoday/2020/03/Lentera-Today-20032020.pdf"><jw:cdn_url>lenteratoday/2020/03/Lentera-Today-20032020.pdf'),
    'https://cdn.lentera.co/c/newscenter/lenteratoday/2020/03/Lentera-Today-20032020.pdf');
  assert.equal(attachmentFromLegacy('<jw:site_url>upload/Epaper/09042026.pdf'), 'https://lenteratoday.com/upload/Epaper/09042026.pdf');
  assert.equal(attachmentFromLegacy(''), null);
  assert.equal(attachmentFromLegacy(null), null);
});

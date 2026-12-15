# Audit Dump Vendor: `jw_blog` dan `jw_blog_category`

Dump diterima dari vendor lama lewat WhatsApp pada 15 Des 2026 (Jalur A, [02](02-RENCANA-EKSEKUSI-DAN-MIGRASI.md) Gate 2).
Pesan vendor: hanya tabel blog dan kategori, karena sistem baru dibangun sendiri.

| Berkas | Ukuran | SHA-256 |
|---|---|---|
| `lentera-blog.zip` | 77.176.139 byte | `30db5e11e0e98c5f8ba683dce490e8fc553741d30d4c3751e5cef699dd37c4bd` |
| `lentera-blog.sql` (isi zip) | 264.789.523 byte | `8132f63a72d46d7653758b2427d98c69a947352e8921586998734c19b731a656` |

Kedua berkas berisi data produksi dan masuk `.gitignore`. Jangan pernah di-commit.

## 1. Identitas sumber

- Header dump: HeidiSQL 10.2, **MariaDB 10.4.27 di Win64, host 127.0.0.1**, database `jw_lentera`.
  Artinya dump diambil dari salinan di komputer lokal, bukan langsung dari server produksi (lihat temuan 4.1).
- Awalan `jw_` adalah nama tabel CMS vendor. Istilah "JW" di catatan rapat merujuk ke sini. Klaim bahwa
  JW adalah penyedia hosting "JuaraWeb" tidak terbukti.
- Engine MyISAM, tanpa foreign key. Charset `utf8mb4` untuk blog, `utf8` (utf8mb3) untuk kategori.
- Diimpor tanpa error ke MySQL 8.4.7. Jumlah baris sama dengan header dump: 75.715 blog dan 82 kategori.

## 2. Arti kolom (dari data, bukan dari dokumentasi vendor)

| Kolom | Arti | Bukti |
|---|---|---|
| `jw_blog.id` | ID di URL `/post/item/{id}` | ID 100, 114, 115, 118, 120000, 215621, 217767 sama dengan judul di situs live |
| `blog_category_id` | Satu atau lebih ID kategori, dipisah `;` (`'9; 13; 40'`), yang pertama kategori utama | 1.256 kombinasi berbeda |
| `blog_shift_id` | ID salinan di News Center (`c/newscenter`). Ada di 14.504 baris, mulai 2025 | Semua gambar baris ini di bawah `news/{yymm}/` |
| `blog_status` | 2 = terbit (75.683), 1 = draf (32) | |
| `blog_image`, `blog_content`, `blog_url` | HTML atau path dengan token `<jw:cdn_url>` dan `<jw:site_url>` | Dicek di halaman live 15 Des 2026 |
| `blog_url` | Lampiran: PDF e-paper (kategori 37) atau MP4 | `upload/Epaper/09042026.pdf` |
| `blog_counter` | Jumlah baca, total 12.468.507 | |
| `blog_featured` | Tanda artikel unggulan | |
| `blog_date` | Tanggal terbit. `2000-01-01 00:00:00` berarti kosong | |
| `cby` / `mby` | ID penulis dan penyunting. Tabel user tidak ikut dikirim | 60.774 baris bernilai 0 |
| `jw_blog_category.bloc_parent_id` | Pohon kanal (9 Pemerintahan di bawah 18 Aktual, di bawah 2 News) | |
| `bloc_type` | 1 berita, 2 halaman, 4 galeri, 5 updates, 6 testimoni, 7 shout | |
| `bloc_shortcut` | Urutan atau tampil di menu (0 = tidak tampil) | |
| `bloc_title` | Nama, bisa berisi warna: `Transmigrasi\|#2a3d4e` | |

Token: `<jw:cdn_url>` = `https://cdn.lentera.co/c/newscenter/`, `<jw:site_url>` = `https://lenteratoday.com/`.

## 3. Pemetaan ke skema Lentera

Kolom yang ditambahkan ke [`db/schema.sql`](../db/schema.sql) agar tidak ada data lama yang hilang:

- `categories`: `parent_id`, `kind`, `menu_order`, `color`, `image_url`, `description`, `is_active`.
- `articles`: `is_featured`, `attachment_url`, `meta_title`, `meta_description`, `meta_keyword`,
  `legacy_shift_id`, `legacy_author_id`, `legacy_extra` (JSON berisi sisa kolom `jw_blog` apa adanya).

| `jw_blog` | Lentera |
|---|---|
| `id` | `articles.id` (BR-02) |
| ID kategori pertama / sisanya | `articles.category_id` / `article_categories` |
| `blog_title` | `title` (entity HTML seperti `&amp;` didekode), `slug` (dari judul mentah, aturan di 4.3) |
| `blog_content` | `body_html` dengan token di-resolve. Disanitasi saat tampil (`cleanArticleHtml`) |
| `blog_image` | `cover_object_key` (path di-decode, mis. `upload/Epaper/cover 1 (139).jpg`) |
| `blog_counter` | `article_stats.views` |
| semua baris | `article_tenants` ke tenant `lenteratoday.com` |

## 4. Temuan

### 4.1 KRITIS: ID artikel 2025 ke atas di dump tidak sama dengan ID di situs live

Hasil cek halaman publik pada 15 Des 2026:

| ID | Judul di situs live | Judul di dump (ID sama) | ID artikel itu di dump |
|---|---|---|---|
| 120000 | Ledek Wasit Berbuntut Hukuman 3 Laga bagi Lewandowski | sama | 120000 |
| 215621 | Mendag Budi Didampingi Bupati Rini Resmikan Pasar | sama | 215621 |
| 216547 | DPRD Apresiasi Diskan Palangka Raya | lain | 216548 |
| 218331 | Gus Fawait Sampaikan Langkah Strategis Pemkab | lain | 218333 |
| 223823 | Trump Teken Tarif Impor Obat Bermerek | lain | 223826 |
| 229000 | Sopir Avanza Jadi Tersangka | lain | 229014 |
| 230600 | PBB: 100 Ribu Warga Lebanon Mengungsi | lain | 230612 |

Artikel lama masih cocok. Mulai April 2025, ID di dump bergeser 1 sampai 14, dan selisihnya tidak selalu naik.
Bersama header "Win64, 127.0.0.1", dugaan terkuat: dump berasal dari salinan lokal vendor yang mengisi ulang
ID sendiri, bukan dari database produksi. **Dump ini belum boleh dipakai untuk cutover.** Kalau dipakai,
URL artikel 2025 ke atas akan menampilkan artikel yang salah (melanggar BR-01 dan BR-02).

Langkah selanjutnya: minta vendor mengirim dump `jw_blog` dari server produksi. Lalu cocokkan ID dan judul
dengan baseline Gate 1 memakai `tools/url-parity`. Sejak 15 Des 2026, sitemap anak (`sitemap-post-N.xml`) menjawab
HTTP 403, jadi baseline perlu ekspor GSC atau izin dari vendor. Blokir itu tidak boleh diakali.

### 4.2 Dump tidak lengkap

- Artikel terakhir di dump bertanggal 9 Mar 2026 (ID 230657). Beranda live pada 15 Des 2026 sudah sampai ID 242228.
  Artinya sekitar 9 bulan artikel belum ada.
- Tabel lain tidak ikut: user (penulis), banner iklan, halaman, reels, kemungkinan tabel sinkronisasi News Center.
  Tanpa tabel user, penulis disimpan sebagai `legacy_author_id`.
- 1.331 cover berasal dari era WordPress: 1.308 URL `http://lenteratoday.com/wp-content/uploads/...` (server lama
  menjawab 301) dan 23 path server `/home/vilentra/public_html/...` (sudah rusak di sistem lama). Disimpan di
  `legacy_extra.cover_unmigrated`. 154 isi artikel juga masih memuat tautan `wp-content`. Perlu folder
  `wp-content/uploads` dari vendor.

### 4.3 Aturan slug

Importer memakai aturan yang sama dengan `legacySlug()` di News Center: tanda baca dihapus tanpa pemisah,
diakritik dihapus, spasi jadi `-`, tanda hubung berderet digabung, huruf besar dan kecil dipertahankan.
Hasilnya sama persis untuk ID 100, 115, 118 dan pola `/post/item/10/Peran-Besar-Tuhan`.

Belum terkonfirmasi untuk 26 judul yang berisi entity (`&amp;`, `&nbsp;`) dan judul dengan huruf berdiakritik
(`Jelačić` menjadi `Jelacic`). Karena slug hanya kosmetik (ID adalah kunci), selisih slug hanya menghasilkan satu 301 ke slug kanonik.

### 4.3a Zona waktu

Kolom tanggal vendor berisi jam lokal tanpa zona, sedangkan skema Lentera menyimpan UTC ([CODE_STYLE.md](CODE_STYLE.md)).
Importer mengurangi offset `--source-utc-offset` (default `+07:00`, WIB). Ini asumsi yang harus dikonfirmasi vendor
(zona waktu server MariaDB produksi). Kalau salah, semua jam terbit bergeser sebesar selisihnya.

### 4.4 Isi artikel

- 60.717 artikel memuat komentar blok WordPress (`<!-- wp:paragraph -->`). Komentar ini dibuang sanitizer saat tampil.
- 26 iframe, hampir semuanya sisa iklan yang tertempel (doubleclick, safeframe, dable), dan 1 `<script>`.
  Semuanya dibuang sanitizer. Ini benar dari sisi keamanan ([SECURITY.md](SECURITY.md) bagian 3).
- Ada karakter U+2028 di isi artikel. Importer memecah baris hanya pada `\n`, karena `node:readline` juga memotong di U+2028.
- Kategori duplikat: Wisata 26/77, Human Interest 12/80, Ibadah Haji 60/82, Sepak Bola 70/84. Semuanya dipertahankan,
  karena ID kategori adalah bagian URL `/category/{id}/{Name}`.

### 4.5 CDN vendor

`cdn.lentera.co` mengirim JPEG dengan header `Content-Type: application/xml` (dicek dengan range request, isinya `FF D8 FF`).
Browser masih bisa menampilkan gambarnya. `tools/media-copy` menentukan content-type dari ekstensi file,
jadi R2 akan mengirim header yang benar.

## 5. Cara menjalankan ETL

```bash
# 1. Pulihkan dump vendor ke database sumber (nama asli: jw_lentera)
mysql -e "CREATE DATABASE jw_lentera CHARACTER SET utf8mb4"
mysql jw_lentera < lentera-blog.sql
# 2. Database target kosong dari skema, lalu tenant
mysql -e "CREATE DATABASE lentera CHARACTER SET utf8mb4"
mysql lentera < db/schema.sql
mysql lentera -e "INSERT INTO tenants (id, code, hostname, display_name) VALUES (1,'today','lenteratoday.com','Lentera Today')"
# 3. Bangun SQL impor + laporan, lalu muat (hasilnya tidak di-commit)
cd tools && MYSQL_HOST=127.0.0.1 MYSQL_PWD=... npm run etl:jw -- --source-db jw_lentera --out jw-import.sql --report jw-import-report.json
mysql lentera < jw-import.sql
```

Sebelum go-live, jalankan ulang dengan `--auto-increment-floor <ID live tertinggi + 1>`. Tujuannya agar artikel baru
dari News Center tidak memakai ID yang sudah dipakai sistem lama.

## 6. Hasil verifikasi (15 Des 2026, MySQL 8.4.7 lokal, build produksi `next start`)

### 6.1 Impor

| Cek | Sumber | Hasil impor |
|---|---|---|
| Artikel | 75.715 | 75.715 (75.683 terbit, 32 draf) |
| Kategori | 82 | 82, 0 parent hilang, 0 ID kategori tidak dikenal |
| Tautan kategori tambahan | - | 18.258 |
| Total `blog_counter` | 12.468.507 | 12.468.507 di `article_stats` |
| Artikel tanpa kategori di sumber | 14 | diberi kategori 2 News, ditandai `legacy_extra.category_fallback` |
| Judul berisi tag HTML | 3 | tag dibuang dari judul dan slug |
| `blog_url` berupa potongan HTML rusak | 1.175 dari 1.690 | diambil URL pertama; 0 lampiran rusak setelah impor |

### 6.2 Uji end-to-end seluruh data (setiap baris sumber terhadap halaman yang dirender)

Nilai yang diharapkan dihitung dari baris `jw_blog` sumber, bukan dari tabel hasil impor.

| Cek per artikel terbit (75.683) | Lulus |
|---|---|
| URL kanonik menjawab 200 | 75.683 |
| Slug salah menjawab satu 301 ke URL kanonik | 75.683 |
| `<h1>` sama dengan judul sumber | 75.683 |
| `<link rel="canonical">` ke `https://lenteratoday.com/post/item/{id}/{slug}` | 75.683 |
| Tanggal tampil sama dengan `blog_date` (WIB) | 75.683 |
| Tautan kategori utama benar | 75.669 (+14 kategori cadangan) |
| Cover dari aset pusat `cdn.lentera.co` | 73.843 (`c/newscenter`) + 405 (`upload/`); 1.331 cover era WordPress memang belum dimigrasi; 104 tanpa cover |
| Tidak ada token `<jw:` dan tidak ada `<iframe>` di halaman | 75.683 |
| Seluruh teks isi artikel identik dengan sumber | 75.683. Sebanyak 1.199 sempat gagal karena kotak "Baca juga" dan slot iklan yang disisipkan di tengah isi; dibandingkan ulang per blok isi, semuanya identik |
| Lampiran (PDF e-paper, MP4) ditampilkan | **395 dari 1.687 (celah fitur, belum ada di halaman)** |

| Cek lain | Hasil |
|---|---|
| Draf (32) | semua 404 |
| Kategori (82) | semua 200 |
| Sitemap | 77 file, berisi tepat 75.683 artikel terbit: tidak ada yang hilang, tidak ada yang berlebih |
| Suite otomatis | `tools` 35/35, lint, typecheck, Vitest 67/67, e2e admin 20/20, paritas URL 134/134, `db/smoke-test.sql` |
| Penguncian login | 5 kali gagal lalu 429, juga untuk password benar (diuji langsung) |
| Keamanan | `.env`, `.git/config`, `package.json`, `wp-login.php`, path traversal: 404; API admin tanpa login 401; Origin asing 403; XSS di pencarian ter-escape; tidak ada open redirect |

### 6.3 Perbaikan dari uji ini

| Temuan | Dampak | Perbaikan |
|---|---|---|
| "Terpopuler" mengurutkan seluruh artikel | 772 ms per halaman | Membaca `ix_stats_views` dengan `STRAIGHT_JOIN`; artikel 0,7 s jadi 15 ms, beranda 0,8 s jadi 0,07 s |
| Daftar reels memindai semua artikel | 143 ms | Index `ix_articles_kind` |
| 14 artikel tanpa kategori | HTTP 500 | Kategori cadangan saat impor |
| Tagline tenant tidak ada di MySQL | Judul beranda "Lentera Today:" | Kolom `tenants.tagline`, isi live "Terkini, Berimbang, dan Terpercaya" |
| Tidak ada `og:image` | Pratinjau WhatsApp/Facebook tanpa gambar | `og:image` dan `twitter:card` dari cover |
| `/ads.txt` 404 | Iklan AdSense bisa berhenti dibayar | `ads.txt` per domain, diisi lewat admin "Iklan & slot" (ARCHITECTURE 5.2). Isi live lenteratoday.com: `google.com, pub-7789735954443412, DIRECT, f08c47fec0942fa0`; kepemilikan dikonfirmasi ke Lentera |

### 6.4 Perbandingan dengan situs live (sampel 15 Des 2026)

Sampel kecil: 34 path (ditambah 3 halaman artikel untuk pengecekan khusus), berurutan, jeda 1,5 detik, termasuk 20 artikel acak dari rentang ID yang cocok.
Tidak ada probe keamanan ke server vendor.

| Aspek | Situs lama (live) | Sistem baru |
|---|---|---|
| Judul, H1, kategori utama (23 artikel) | sama | sama |
| Slug salah | 200, canonical ikut slug yang diminta (duplikasi URL tidak tertangani) | satu 301 ke URL kanonik |
| URL artikel 2025 ke atas | ID live | ID dump bergeser 1 sampai 14 (temuan 4.1) |
| Foto galeri `[image_N]` (310 artikel, 2024 sampai 2026) | tampil dari `circlegallery` | tidak tampil, tabel galeri tidak ada di dump |
| Lampiran e-paper/video | tampil | belum tampil (tahap tampilan) |
| Menu kanal | EPaper, Headline, Trending, ... | memuat kategori teknis "Page" dan "News" (tahap tampilan: pakai `menu_order`/`kind`/`is_active`) |
| Waktu respons halaman artikel | median 528 ms, maks 2,5 s (dari Indonesia lewat internet) | 15 ms lokal tanpa cache (tidak sebanding langsung) |
| Ukuran HTML halaman artikel | sekitar 34 sampai 47 KB | sekitar 170 KB (payload React, perlu dioptimasi) |
| Header keamanan | tidak ada; `Server: nginx/1.18.0 (Ubuntu)` terbuka; cookie `ci_session` (CodeIgniter) | HSTS, nosniff, X-Frame-Options, Referrer-Policy, Permissions-Policy; versi server tidak dibocorkan; **belum ada CSP** |
| `Cache-Control` halaman publik | `no-store` | `private, no-store`: cache edge Cloudflare butuh aturan override atau header `public` (lihat ARCHITECTURE bagian 4) |
| Sitemap | `sitemapindex` baru (`sitemap-pages.xml`, ...); `sitemap-post-N.xml` lama 403 | `sitemap.xml` + `/sitemap-posts/N.xml` |
| robots.txt | memblokir `/admin/`, `/adminpage/`, `/system/`, `/application/`, `/api/` | `/search`, `/admin`, `/api/` (diperbaiki 15 Des 2026) |
| Pencarian | `/search?q=` 404 (URL lain) | `/search?q=` 200 |

### 6.5 Sisa risiko yang diketahui

- Hitungan artikel kanal terbesar (kategori 9, 18 ribu artikel) masih sekitar 150 ms per permintaan tanpa cache. Redis menutupnya di produksi.
- Respons 429 hanya muncul untuk email terdaftar, jadi email staf bisa ditebak. Penguncian per akun juga bisa disalahgunakan untuk mengunci akun wartawan. Mitigasi: rate limit per IP di Cloudflare WAF.
- Belum ada `Content-Security-Policy`.

## 7. Permintaan ke vendor (tertulis)

1. Dump `jw_blog` dan `jw_blog_category` **dari server produksi** (bukan salinan lokal), sampai tanggal permintaan.
2. Tabel user/penulis, banner iklan, halaman, dan tabel yang menghubungkan artikel antar portal (jika ada).
3. Folder media: bucket `cdn.lentera.co`, folder `/upload/`, dan `wp-content/uploads`.
4. Zona waktu server database produksi.

Draf pesan siap kirim: [templates/CHAT-VENDOR-2026-12.md](templates/CHAT-VENDOR-2026-12.md).

# API

Semua antarmuka di dokumen ini **sudah diimplementasikan dan diuji** (per 25 Sep 2026) di
`apps/web` dan `tools/`. Bukti pengujian ada di [TESTING.md](TESTING.md).

## A. Antarmuka HTTP publik

Setiap respons dilayani per domain (tenant) berdasarkan header `Host`. Di lokal, `localhost` adalah
tenant `today` dan `{code}.localhost` (mis. `regional-3.localhost`) adalah tenant dengan kode itu.

### A.1 Halaman dan berkas

| Metode, path | Respons | Catatan |
|---|---|---|
| `GET /` | 200 HTML | Beranda tenant |
| `GET /post` | 200 HTML | Terbaru; `?page=N` (13 per halaman) |
| `GET /post/item/{id}/{slug}` | 200 HTML | Artikel. `{id}` = ID artikel lama (BR-02). Reels juga dijawab di sini, seperti sistem lama |
| `GET /reels/{id}/{slug}` | 200 HTML | Hanya artikel `kind = reel`; canonical ke path reels (sistem lama self-canonical, observasi 25 Sep 2026). `?videoId=` lama dipertahankan |
| `GET /category/{id}/{slug}` | 200 HTML | Kanal utama atau tambahan; `?page=N` |
| `GET /post/{id}/{slug}` | 200 HTML | Halaman statis, kunci `(tenant, id)` |
| `GET /tag/{slug}` | 200 HTML | Ruang URL baru; tidak bertabrakan dengan URL lama |
| `GET /search?q=...` | 200 HTML | Maks. 100 karakter, maks. 6 kata, semua harus cocok; `noindex` |
| `GET /main/banner_ref/{id}` | **302** ke tautan pengiklan, atau kembali ke halaman asal | Tautan klik iklan lama tetap hidup; klik dihitung. 302 karena tujuan berubah dari waktu ke waktu; `X-Robots-Tag: noindex` |
| `GET /upload/{path}` | **301** ke `{MEDIA_BASE_URL}/upload/{path}` | Gambar lama di domain utama (observasi: 28 rujukan di beranda) tetap tampil setelah folder disalin ke bucket |
| `GET /media/{key}` | 200 berkas / 404 | Hanya driver lokal (pengembangan). Produksi memakai `cdn.lentera.co` |
| `GET /robots.txt` | 200 | Memuat `Sitemap:` |
| `GET /sitemap.xml` | 200 `sitemapindex` | `Cache-Control: public, max-age=300` |
| `GET /sitemap-posts/pages.xml`, `/sitemap-posts/{n}.xml` | 200 `urlset` / 404 | 1.000 artikel per berkas; hanya artikel yang domain primernya tenant ini |

### A.2 Kontrak redirect (BR-01)

Dijalankan di `src/proxy.ts` sebelum halaman dirender. Semua redirect path berstatus **301**,
tepat satu langkah, dan mempertahankan query string. Helper `redirect()`, `permanentRedirect()`,
dan `redirects` milik Next.js hanya menghasilkan 307/308, jadi tidak dipakai untuk URL lama.

| Kondisi | Respons |
|---|---|
| Host tidak dikenal | `404` teks `Domain tidak dikenal` |
| Host alias (mis. `www.lenteratoday.com`) | `301` ke `https://{hostname kanonik}{path}{query}` |
| Path artikel/reels/kanal/halaman persis kanonik | halaman (`200`) |
| Slug salah, tanpa slug, beda huruf, garis miring akhir | `301` ke path kanonik |
| Path cocok `legacy_url_lookup` | `301` ke `target_path` |
| ID tidak ada, belum terbit, ditarik, atau tidak tampil di tenant ini | `404` |
| Path lain dengan garis miring akhir | `301` ke path tanpa garis miring |

Proxy tidak berjalan untuk `/_next/`, `/api/`, `/admin`, `/media/`, `robots.txt`, dan `sitemap*`.

### A.3 Header dan metadata

- Setiap respons: `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`,
  `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy`, `Permissions-Policy`; tanpa `X-Powered-By`.
- Artikel: `<link rel="canonical">` ke domain primer, Open Graph, JSON-LD `NewsArticle`.
- Seluruh respons `/api/v1` diberi `Cache-Control: no-store`.

## B. API News Center (`/api/v1`)

### B.1 Aturan umum

| Aspek | Implementasi |
|---|---|
| Autentikasi | Cookie sesi `HttpOnly`, `SameSite=Lax`; di HTTPS bernama `__Host-lentera_admin` dan `Secure`. Token acak 256 bit; database hanya menyimpan SHA-256-nya. Umur maksimal 12 jam, idle 2 jam |
| 2FA | Wajib untuk `admin` dan `redaktur` (TOTP RFC 6238). Tanpa verifikasi, semua endpoint selain `auth/*` menjawab `403 mfa-required`. Token sesi dirotasi setelah 2FA lulus |
| Penguncian | 5 kali gagal (password atau kode 2FA) mengunci akun 15 menit (`429 locked`) |
| CSRF | Metode yang mengubah data wajib header `x-csrf-token` yang cocok dengan sesi. Header `Origin` lintas situs ditolak (`403 bad-origin`) di semua endpoint, termasuk login |
| Otorisasi | Diperiksa di setiap handler, bukan di proxy |
| Error | `application/problem+json` (RFC 9457) |
| Idempotensi | `Idempotency-Key` pada `POST`; respons diputar ulang dengan header `Idempotent-Replayed: true`. Kunci dicakup per pengguna, metode, dan path; kedaluwarsa 24 jam |
| Paginasi | `?cursor={id terakhir}&limit=` (maks. 100); respons memuat `nextCursor` |

### B.2 Endpoint

| Metode, path | Peran | Fungsi dan aturan |
|---|---|---|
| `GET /health` | publik | Status DB, cache, dan driver storage |
| `POST /auth/login` | publik | `{email, password}` menjawab `{user, next: done\|mfa\|enroll, csrfToken}` |
| `POST /auth/2fa/setup` | sesi | Membuat secret baru (disimpan terenkripsi AES-256-GCM); menjawab `{secret, otpauthUri}` |
| `POST /auth/2fa/verify` | sesi | `{code}`; mengaktifkan 2FA bila belum aktif, merotasi sesi |
| `GET /auth/me`, `POST /auth/logout` | sesi | - |
| `GET /articles` | semua | Filter `status`, `tenant`, `q`. Wartawan hanya melihat artikelnya sendiri |
| `POST /articles` | admin, redaktur, wartawan | Membuat draf; slug dibentuk dari judul (gaya lama); HTML disanitasi |
| `GET, PATCH /articles/{id}` | pemilik atau redaktur | Wartawan hanya mengubah draf/review miliknya. Mengubah slug artikel yang pernah terbit: `409 slug-frozen` (BR-02). `status: "review"` mengirim ke redaktur |
| `POST /articles/{id}/publish` | admin, redaktur | `{tenants: ["today","regional-1"], primary: "today"}`. Satu transaksi: status, tanggal terbit, `article_tenants`, `publish_log`. Domain primer artikel yang pernah terbit tidak bisa dipindah (`409 primary-frozen`). Reels wajib punya video |
| `PUT /articles/{id}/tenants` | admin, redaktur | Pengganti tombol "sync" (BR-04). Domain primer tidak boleh dilepas (`409 primary-required`) |
| `POST /articles/{id}/unpublish` | admin, redaktur | URL menjawab 404 di semua domain |
| `POST /media/uploads` | semua peran | `{contentType, size}`; menjawab URL PUT bertanda tangan (R2 presigned SigV4, atau driver lokal ber-HMAC), berlaku 10 menit. Tipe: JPEG, PNG, WebP, MP4, PDF |
| `GET /tenants`, `/categories`, `/tags` | semua | Daftar referensi |
| `GET, PUT /tenants/{code}/ad-slots` | admin, iklan | Setiap slot wajib punya `width` dan `height` bulat 1-2000 (anti-CLS) |
| `GET, POST /tenants/{code}/banners`, `PATCH /banners/{id}` | admin, iklan | Slot harus ada di konfigurasi domain; tautan hanya `http(s)` |
| `GET, POST, DELETE /redirects?tenant=` | admin | Menolak loop dan rantai di kedua arah (`409 redirect-chain`) |
| `GET, POST /users` | admin | Password awal minimal 12 karakter |
| `POST /views/{id}` | publik (beacon) | Menambah hitungan baca; `Origin` lintas situs ditolak |

### B.3 Contoh error

```http
HTTP/1.1 409 Conflict
Content-Type: application/problem+json

{
  "type": "https://lenteratoday.com/problems/slug-frozen",
  "title": "Slug artikel terbit tidak bisa diubah",
  "status": 409,
  "detail": "Artikel 238101 sudah terbit; URL-nya sudah terindeks (BR-02).",
  "instance": "/api/v1/articles/238101"
}
```

| Status | Kapan |
|---|---|
| 400 | Parameter atau JSON tidak valid |
| 401 | Belum login, password salah, kode 2FA salah |
| 403 | Peran tidak cukup, 2FA belum lulus, CSRF salah, Origin lintas situs |
| 404 | Tidak ada, atau di luar hak pengguna |
| 409 | Aturan bisnis (slug beku, domain primer, rantai redirect, email ganda) |
| 413, 415 | Berkas terlalu besar, tipe berkas tidak diizinkan |
| 422 | Validasi isi (judul, kategori, slot iklan, URL banner) |
| 429 | Akun terkunci sementara |

## C. Antarmuka data internal (`Store`)

`apps/web/src/lib/types.ts` mendefinisikan `Repository` (baca publik) dan `AdminRepository` (tulis).
Dua implementasi, `memory.ts` dan `mysql.ts`, lulus rangkaian e2e yang sama. `cache.ts` membungkus
metode baca dengan Redis bila `REDIS_URL` diset; setiap penulisan admin menaikkan versi cache domain
yang terdampak dan memanggil purge Cloudflare per URL bila kredensialnya tersedia.

Aturan bisnis tidak ada di store, melainkan di `src/lib/admin/service.ts`, sehingga kedua backend
berperilaku identik.

## D. CLI alat migrasi (`tools/`)

| Perintah | Argumen | Keluaran | Kode keluar |
|---|---|---|---|
| `node url-baseline/crawl.mjs` | `--sitemap URL` (wajib), `--out`, `--concurrency` (2), `--delay-ms` (500), `--limit`, `--no-probe` | CSV `url,host,path,kind,legacy_id,status,location,error` | 0 / 2 |
| `node url-parity/check.mjs` | `--baseline`, `--target` (wajib), `--host`, `--out`, `--concurrency` (4) | CSV `path,baseline_status,verdict,detail` | 0 lulus, **1 ada yang gagal**, 2 |
| `node media-copy/copy.mjs` | `--src DIR`, `--endpoint`, `--bucket` (wajib kecuali `--dry-run`), `--prefix`, `--concurrency` (4), `--out`, `--sql`; env `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` | Manifest CSV (sha256, md5, status) + SQL `media_assets` | 0 / **1 bila ada error atau ETag tidak cocok** / 2 |

`media-copy` hanya membaca folder lokal hasil serah terima vendor (Jalur A), tidak pernah bucket
vendor. Objek yang sudah ada dengan ETag sama dilewati, sehingga aman diulang.

# Arsitektur Sistem

Dokumen ini menggambarkan *bentuk* sistem. Alasan memilih tiap komponen ada di
[01-ARSITEKTUR-REKOMENDASI.md](01-ARSITEKTUR-REKOMENDASI.md); urutan eksekusi ada di
[02-RENCANA-EKSEKUSI-DAN-MIGRASI.md](02-RENCANA-EKSEKUSI-DAN-MIGRASI.md).

## 1. Kondisi saat ini (observasi 25 Sep 2026)

```
Pengunjung ──DNS (Huawei Cloud DNS, TTL A 300s)──> lenteratoday.com  110.239.67.141  nginx/1.18.0
                                                     │  8 database MySQL, tombol "sync" menyalin teks
Gambar ──> cdn.lentera.co ──CNAME──> CDN Huawei ──> bucket (path /c/newscenter/news/{yymm}/...)
Delegasi NS di zona .com: TTL 172800 s (48 jam)
```

## 2. Kondisi target

```mermaid
flowchart LR
  U[Pengunjung] --> CF[Cloudflare edge<br/>DNS, TLS, WAF, cache]
  R[Redaksi, admin iklan] --> CF
  CF --> APP[Next.js 16 app<br/>proxy.ts: tenant + URL contract 301<br/>portal 9 domain + /admin + /api/v1]
  APP --> RD[(Redis 8<br/>read-through cache,<br/>versi per domain)]
  APP --> DB[(MySQL 8.4<br/>satu DB multi-tenant)]
  U --> CDN[cdn.lentera.co<br/>R2 custom domain]
  R -- PUT presigned SigV4 --> CDN
  APP -- purge per URL saat terbit --> CF
```

Komponen yang sudah diimplementasikan dan diuji ada di [API.md](API.md) dan [TESTING.md](TESTING.md).
Jumlah domain: 1 utama + 8 regional (Gate 0, 25 Sep 2026); nama domain regional masih placeholder.

## 3. Alur request artikel

1. Edge menerima `Host` dan path. Host alias (mis. `www.`) dijawab 301 ke host kanonik.
2. App memetakan `Host` ke `tenants.id`. Host tak dikenal: 404.
3. Path diurai oleh URL contract ([`tools/lib/url-contract.mjs`](../tools/lib/url-contract.mjs)):
   - `/post/item/{id}/{slug}`: cari `articles.id`. Path sama persis dengan kanonik: 200.
     Beda slug, tanpa slug, beda huruf, atau garis miring akhir: satu 301 ke kanonik.
   - `/reels/{id}/{slug}`: aturan yang sama, hanya untuk artikel `kind = reel`.
   - `/category/{id}/{Name}` dan `/post/{id}/{Name}`: aturan yang sama pada `categories`/`pages`.
   - Pola lain: `legacy_url_lookup`, lalu 404.
4. Artikel harus terhubung ke tenant lewat `article_tenants`; bila tidak, 404 di domain itu.
5. Halaman dirender dengan `rel=canonical` ke domain primer artikel.

Logika ini ada di `tools/lib/url-contract.mjs` (acuan) dan `apps/web/src/lib/url-contract.ts` (port), dan
tes paritas memastikan keduanya identik pada 23 kasus.

## 4. Publikasi multi-domain (menggantikan "sync")

Alur di News Center: wartawan menulis draf, mengirim ke review; redaktur mencentang domain tujuan dan
domain primer, lalu menerbitkan. Satu transaksi menulis status, tanggal terbit pertama, baris
`article_tenants`, dan `publish_log`. Tidak ada salinan teks, tidak ada antrean. Setelah itu versi
cache Redis domain terdampak dinaikkan dan URL terkait di-purge di Cloudflare.

## 4a. Cache

| Lapisan | Mekanisme | Invalidasi |
|---|---|---|
| Redis (data) | Read-through untuk metode baca publik; TTL 300 detik (60 detik untuk Terpopuler) | Kunci memuat versi per domain (`lentera:v:{tenantId}`) yang dinaikkan setiap penulisan admin |
| Cloudflare (HTML) | Halaman dinamis Next.js berheader `private, no-cache`; cache edge hanya lewat Cache Rule eksplisit | Purge per URL (maks. 100 URL per request, 5 request/menit di paket Free) |

Syarat operasional Redis: `maxmemory-policy volatile-lru` (atau `volatile-ttl`). Kunci versi tidak
ber-TTL; kebijakan `allkeys-*` bisa menggusurnya dan membuat entri lama terbaca kembali sampai TTL
habis. Bila Redis mati, aplikasi membaca MySQL langsung (cache tidak pernah menjadi titik gagal).
Sesuai dokumentasi Next.js 16, `proxy.ts` harus berjalan sebelum cache edge; jadi Cache Rule
Cloudflare hanya boleh diterapkan pada respons 200 halaman publik, bukan pada `/admin` dan `/api`.

## 5. Media

Objek bucket lama disalin ke R2 dengan key identik (`c/newscenter/news/2609/...`) memakai
`tools/media-copy`, yang memverifikasi setiap objek (ETag = md5) dan menghasilkan SQL `media_assets`.
Folder `/upload/` di domain utama (observasi 25 Sep 2026: logo dan poster reels dilayani dari sana)
disalin dengan prefiks `upload/`; route `/upload/*` menjawab satu 301 ke berkas yang sama di media host.
Unggahan baru dari News Center langsung ke R2 lewat presigned URL, tanpa melewati server aplikasi. Setelah zona
`lentera.co` aktif di Cloudflare, `cdn.lentera.co` dipasang sebagai custom domain bucket. Tautan
absolut di HTML artikel lama tetap valid tanpa perubahan. Verifikasi salinan: jumlah objek dan
`sha256` per objek di `media_assets`.

## 6. Topologi DNS saat migrasi

| Fase | NS `lenteratoday.com` / `lentera.co` | Record menunjuk ke |
|---|---|---|
| Sekarang | Huawei | Server dan CDN lama |
| T-7 hari | Cloudflare (record disalin identik) | Server dan CDN lama |
| T-0 | Cloudflare | App baru; `cdn.lentera.co` ke R2 |
| Rollback | Cloudflare | Kembalikan record ke IP lama (efektif dalam menit, TTL 300 s) |

## 7. Anti-CLS slot iklan

Setiap slot iklan dirender dengan kontainer berukuran tetap (`aspect-ratio` dari
`tenant_configs.ad_slots_config`) sebelum materi iklan dimuat. Ini menjawab keluhan "iklan kepotong"
di transkrip dan menjaga CLS di bawah ambang 0,1.

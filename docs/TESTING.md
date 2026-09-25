# Testing

Tujuan pengujian di proyek ini bukan cakupan baris, melainkan bukti bahwa **BR-01 (tidak ada URL
yang patah), BR-02 (ID sebagai kunci), dan BR-04 (satu artikel, banyak domain)** terpenuhi sebelum
cutover. Semua perintah di bawah sudah dijalankan pada 25 Sep 2026; hasilnya dicatat di bagian 3.

## 1. Lapisan uji

| Lapisan | Alat | Lokasi | Yang dibuktikan |
|---|---|---|---|
| Unit: URL contract acuan | `node:test` | `tools/test/url-contract.test.mjs` | Aturan 200/301/404 untuk semua pola URL lama, termasuk `/reels/` |
| Unit: SigV4 | `node:test` | `tools/test/sigv4.test.mjs` | Presign dan header auth identik byte-per-byte dengan AWS SDK v3 (6 vektor) |
| Integrasi: crawler, paritas, salin media | `node:test` + server tiruan | `tools/test/end-to-end.test.mjs`, `media-copy.test.mjs` | Sitemap tak standar terbaca; 404 dan rantai redirect terdeteksi; ETag tidak cocok menggagalkan salin media |
| Unit: aplikasi | Vitest 5 | `apps/web/src/**/*.test.ts` | Port TypeScript identik dengan acuan; TOTP terhadap vektor RFC; scrypt; AES-GCM; presign; aturan bisnis News Center; store memory |
| Skema | MySQL 8.4 | `db/schema.sql` + `db/smoke-test.sql` | 8 constraint negatif menolak data salah |
| E2E Gate 1 + 3 | Alat produksi terhadap build | `apps/web/scripts/e2e-parity.mjs` | Baseline dari sitemap 100% 200; varian URL lama tepat satu 301 |
| E2E News Center | HTTP nyata (`node:http`, header `Host` per domain) | `apps/web/scripts/e2e-admin.mjs` | Login + TOTP, peran, CSRF, Origin, idempotensi, publikasi multi-domain, visibilitas per domain, beacon, klik banner, upload, `/upload`, redirect, invalidasi cache |
| Statis dan keamanan | ESLint, `tsc`, `npm audit`, Semgrep, CodeQL | `apps/web`, CI | Tanpa error; tanpa temuan |
| Kualitas halaman | Lighthouse 13.5 (mobile, simulasi throttling) | lokal | Skor dan Core Web Vitals lab |
| CI | GitHub Actions | `.github/workflows/` | Semua lapisan di atas pada setiap push dan PR; `actionlint` bersih |

## 2. Perintah

```bash
cd tools && npm test                                   # alat migrasi
cd apps/web && npm run test:all                        # lint, tipe, unit, build, e2e (memory)
# e2e di MySQL 8.4 + Redis (database berisi schema.sql + seed.sql, akun aplikasi DML saja)
DATABASE_URL='mysql://lentera_app:***@127.0.0.1:3306/lentera' REDIS_URL='redis://127.0.0.1:6379' npm run test:e2e
```

## 3. Hasil terakhir (25 Sep 2026)

| Suite | Hasil |
|---|---|
| `tools` | 19/19 lulus |
| `apps/web` Vitest | 66/66 lulus |
| ESLint + TypeScript | 0 error, 0 peringatan |
| Skema + smoke di mysqld 8.4.7 | 18 tabel; 8/8 constraint negatif menolak |
| E2E paritas, backend memory | Gate 1: 71 URL, 0 non-200. Gate 3: 134/134 (71 kanonik + 63 varian lama). Redirect 301 |
| E2E paritas, MySQL 8.4 + Redis 8.10 | 134/134, redirect 301 |
| E2E News Center, backend memory | 19/19 cek |
| E2E News Center, MySQL 8.4 + Redis 8.10 | 19/19 cek; Redis tercatat 7.033 hit, versi cache domain naik saat publikasi; `publish_log` tertulis |
| `npm audit` produksi | 0 kerentanan |
| Semgrep (111 aturan, 159 berkas) | 0 temuan setelah 1 perbaikan (lihat SECURITY.md 3a) |
| `actionlint` | 0 temuan |
| Lighthouse beranda | Performa 99, Aksesibilitas 100, Best Practices 100, SEO 100; LCP 2,1 s; CLS 0; TBT 10 ms |
| Lighthouse artikel | 96 / 100 / 100 / 100; LCP 2,8 s; CLS 0; TBT 0 ms |
| Lighthouse kanal | 96 / 100 / 100 / 100; LCP 2,8 s; CLS 0 |
| Visual | Desktop 1440 px dan mobile 390 px (emulasi perangkat); halaman admin dicek dengan sesi login nyata |

Catatan metodologi: angka Lighthouse adalah uji lab dengan simulasi jaringan seluler dan bervariasi
antar-run (run pertama beranda: LCP 3,2 s, Performa 93). Target Core Web Vitals di PRD diukur dari
data lapangan (CrUX) setelah produksi, bukan dari uji lab ini. Dua temuan aksesibilitas pada run
pertama (kontras tombol bagikan 1,98:1 dan 4,23:1; nama aksesibel logo dan banner) sudah diperbaiki.

## 4. Kasus yang wajib ada sebelum cutover produksi

1. **Baseline penuh produksi** (Gate 1), bukan sampel. Setelah butir 5 di
   [05-TAHAP-3-TINDAKAN-NON-TEKNIS.md](05-TAHAP-3-TINDAKAN-NON-TEKNIS.md) disetujui.
2. **Varian URL dari GSC dan log server**: URL yang pernah terindeks tetapi tidak ada di sitemap
   masuk ke `legacy_url_lookup` dan ikut diuji.
3. **Per domain**: jalankan `check.mjs --host <domain>` untuk setiap tenant.
4. **Uji ulang setiap iterasi build**: paritas dijalankan di CI pada setiap perubahan, bukan sekali di
   akhir (dokumen 03 bagian 4).
5. **UAT oleh QA independen**: publikasi ke banyak domain, dashboard iklan, alur wartawan dan redaktur.
6. **Core Web Vitals** di staging dengan data nyata: LCP <= 2,5 s, INP <= 200 ms, CLS <= 0,1 (Lighthouse
   untuk uji lab, CrUX setelah produksi).

## 5. Aturan

- Perubahan URL contract harus disertai kasus uji baru di **kedua** implementasi (`tools/lib` dan
  `apps/web/src/lib`); tes paritas akan gagal bila keduanya berbeda.
- Perubahan skema wajib lulus `schema.sql` + `smoke-test.sql` di MySQL 8.4.
- Klien uji multi-domain wajib memakai `node:http`, bukan `fetch`: `fetch` diam-diam membuang header
  `Host` kustom sehingga semua cek jatuh ke domain yang sama (ditemukan dan diperbaiki 25 Sep 2026).
- Tes untuk perbaikan keamanan harus terbukti gagal tanpa perbaikan itu (contoh: tes tag GCM terpotong).
- Tes tidak boleh menembak domain produksi Lentera. E2E selalu memakai build lokal.

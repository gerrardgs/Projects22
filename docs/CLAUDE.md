# CLAUDE.md

Panduan operasional untuk Claude Code di repositori ini. Aturan umum agen ada di
[AGENTS.md](AGENTS.md); aturan proyek di [RULES.md](RULES.md).

> Catatan lokasi: Claude Code otomatis memuat `CLAUDE.md` di root repo. File ini ada di `docs/`
> sesuai struktur yang diminta, sehingga dimuat saat Claude bekerja dengan file di `docs/`. Bila
> ingin dimuat di setiap sesi, buat `CLAUDE.md` di root berisi satu baris `@docs/CLAUDE.md`.

## Struktur repo

```
docs/            seluruh dokumen proyek (mulai dari docs/README.md)
docs/templates/  surat dan checklist siap isi
db/schema.sql    DDL MySQL 8.4 (sumber kebenaran skema)
db/smoke-test.sql  uji skema, termasuk constraint negatif
db/seed.sql      data contoh, hasil `npm run db:seed-sql` di apps/web (tidak di-commit)
tools/           alat migrasi Node.js tanpa dependensi (URL contract, crawler, paritas, SigV4, salin media)
apps/web/        Next.js 16: portal, News Center, API (baca apps/web/AGENTS.md: API Next 16 berbeda)
.github/workflows/  CI dan CodeQL
```

## Perintah

```bash
# Tes alat migrasi (harus hijau)
cd tools && npm test

# ETL tabel vendor jw_blog/jw_blog_category ke database Lentera (docs/VENDOR-DUMP-AUDIT.md bagian 5)
cd tools && MYSQL_HOST=127.0.0.1 MYSQL_PWD=... npm run etl:jw -- --source-db jw_lentera --out jw-import.sql

# Aplikasi: lint, tipe, unit, build, e2e paritas
cd apps/web && npm run test:all

# Baseline Gate 1 (jalankan penuh hanya dengan persetujuan pemilik situs)
node tools/url-baseline/crawl.mjs --sitemap https://lenteratoday.com/sitemap.xml --out baseline.csv
# Uji kecil tanpa beban: satu sitemap anak, 5 URL
node tools/url-baseline/crawl.mjs --sitemap https://lenteratoday.com/sitemap-post-1.xml --out smoke.csv --limit 5

# Salin media hasil serah terima vendor ke R2 (uji dulu dengan --dry-run)
R2_ACCESS_KEY_ID=... R2_SECRET_ACCESS_KEY=... node tools/media-copy/copy.mjs --src ./dump/media --endpoint https://ACCOUNT.r2.cloudflarestorage.com --bucket lentera-media --dry-run

# Paritas Gate 3 terhadap staging, per domain
node tools/url-parity/check.mjs --baseline baseline.csv --target https://staging.example --host lenteratoday.com

# Validasi skema di MySQL 8.4 lokal (Homebrew mysql@8.4), database kosong
mysql -uroot -e "CREATE DATABASE lentera_test"
mysql -uroot lentera_test < db/schema.sql && mysql -uroot lentera_test < db/smoke-test.sql
```

## Aturan kerja

- Jangan menjalankan crawl penuh atau request massal ke domain Lentera tanpa izin eksplisit.
- Jangan menyentuh bucket media lama atau endpoint vendor apa pun.
- Dump vendor (`lentera-blog.*`, `dump/`) dan hasil ETL (`jw-import*.sql`) adalah data produksi: jangan di-commit.
- Setiap perubahan `url-contract.mjs` wajib disertai tes di `tools/test/` dan port yang sama di
  `apps/web/src/lib/url-contract.ts` (tes paritas memeriksa keduanya).
- Redirect URL lama hanya lewat `apps/web/src/proxy.ts` (status 301). Helper redirect Next.js
  menghasilkan 307/308 dan melanggar BR-01.
- Setiap perubahan `db/schema.sql` wajib dijalankan ulang bersama `db/smoke-test.sql` di MySQL 8.4.
- Aturan bisnis News Center hanya di `apps/web/src/lib/admin/service.ts`; store (memory/MySQL) tetap bodoh.
- Setiap route API memakai `handler()` dari `src/lib/api.ts` (sesi, 2FA, peran, CSRF, Origin, idempotensi).
- Setelah `npm install <paket>`, bila Vitest gagal "Cannot find native binding": hapus `node_modules` dan
  `package-lock.json`, lalu `npm install` ulang (bug npm dependensi opsional).
- Dokumen: Bahasa Indonesia, tanpa em-dash, klaim faktual bertanggal atau bersumber.

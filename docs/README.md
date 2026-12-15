# Indeks Dokumentasi: Transformasi Sistem Lentera Today

Seluruh dokumen proyek berada di folder ini. Urutan baca yang disarankan bila waktu terbatas:
**05 (tindakan mendesak), lalu PRD, lalu 02 (rencana), lalu DOCUMENTATION (bukti dan koreksi)**.

## Analisis dan keputusan

| Dokumen | Isi |
|---|---|
| [01-ARSITEKTUR-REKOMENDASI.md](01-ARSITEKTUR-REKOMENDASI.md) | Alasan menerima/menolak komponen dua proposal sebelumnya |
| [02-RENCANA-EKSEKUSI-DAN-MIGRASI.md](02-RENCANA-EKSEKUSI-DAN-MIGRASI.md) | Gate 0-5, jalur data sah, cutover DNS (urutan dikoreksi) |
| [03-TIM-HARGA-DAN-AI.md](03-TIM-HARGA-DAN-AI.md) | Komposisi tim, kerangka harga, batas AI |
| [04-RISIKO-LEGAL-DAN-KONTRAK.md](04-RISIKO-LEGAL-DAN-KONTRAK.md) | Celah draf PKS dan checklist tanda tangan |
| [05-TAHAP-3-TINDAKAN-NON-TEKNIS.md](05-TAHAP-3-TINDAKAN-NON-TEKNIS.md) | Tindakan manusia yang belum bisa dieksekusi kode, termasuk **domain kedaluwarsa 8 Okt 2026** dan nama 8 domain regional |

## Produk dan aturan

| Dokumen | Isi |
|---|---|
| [PRD.md](PRD.md) | Masalah, metrik, kebutuhan fungsional |
| [RULES.md](RULES.md) | Aturan bisnis BR, aturan gerbang, akses data, AI |
| [DOCUMENTATION.md](DOCUMENTATION.md) | Metodologi (PICO, klasifikasi riset), uji silang 23 klaim, plausibility review, rencana operasional |

## Teknis

| Dokumen | Isi |
|---|---|
| [ARCHITECTURE.md](ARCHITECTURE.md) | Kondisi saat ini vs target, alur request, topologi DNS |
| [TECHSTACKS.md](TECHSTACKS.md) | Versi stack terverifikasi per 25 Sep 2026 |
| [DATABASE.md](DATABASE.md) | MySQL 8.4, risiko impor, alur ETL |
| [VENDOR-DUMP-AUDIT.md](VENDOR-DUMP-AUDIT.md) | Audit dump `jw_blog`/`jw_blog_category` 15 Des 2026, pemetaan kolom, temuan ID, cara menjalankan ETL |
| [SCHEMA.md](SCHEMA.md) | Kontrak tabel, diagram relasi, aturan canonical |
| [SECURITY.md](SECURITY.md) | Temuan observasi pasif, M-06, checklist |
| [CODE_STYLE.md](CODE_STYLE.md) | Konvensi JS/TS, SQL, Git |
| [DESIGN.md](DESIGN.md) | Prinsip UX portal dan admin |
| [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md) | Token, slot iklan anti-CLS, komponen |
| [API.md](API.md) | Antarmuka HTTP publik, kontrak redirect, API News Center `/api/v1`, antarmuka data, CLI alat migrasi (semua terimplementasi dan teruji) |
| [TESTING.md](TESTING.md) | Lapisan uji, perintah, hasil terakhir |
| [DEBUGGING.md](DEBUGGING.md) | Runbook diagnosis: 404, redirect, canonical, DNS, media, impor DB, aplikasi |

## Untuk agen AI

| Dokumen | Isi |
|---|---|
| [AGENTS.md](AGENTS.md) | Wewenang dan larangan agen |
| [CLAUDE.md](CLAUDE.md) | Perintah dan alur kerja Claude Code |

## Templat siap pakai

- [templates/GATE-0-CHECKLIST.md](templates/GATE-0-CHECKLIST.md)
- [templates/SURAT-PERMINTAAN-DATA-VENDOR.md](templates/SURAT-PERMINTAAN-DATA-VENDOR.md)

## Artefak yang bisa dieksekusi

| Artefak | Fungsi | Status |
|---|---|---|
| [`../tools/lib/url-contract.mjs`](../tools/lib/url-contract.mjs) | Aturan 200/301/404 (BR-01, BR-02), termasuk reels | Tes unit lulus; identik dengan port aplikasi pada 23 kasus |
| [`../tools/media-copy/copy.mjs`](../tools/media-copy/copy.mjs) | Salin media vendor ke R2 dengan verifikasi ETag | Tes integrasi lulus, termasuk deteksi korupsi |
| [`../tools/lib/sigv4.mjs`](../tools/lib/sigv4.mjs) | Tanda tangan AWS SigV4 untuk R2 | Identik dengan AWS SDK v3 pada 6 vektor |
| [`../tools/url-baseline/crawl.mjs`](../tools/url-baseline/crawl.mjs) | Baseline Gate 1 dari sitemap | Tes lokal lulus; smoke test live 5 URL, semua 200 |
| [`../tools/url-parity/check.mjs`](../tools/url-parity/check.mjs) | Uji paritas Gate 3 | Tes lokal lulus, termasuk deteksi 404 dan rantai redirect |
| [`../db/schema.sql`](../db/schema.sql) | Skema MySQL 8.4 (18 tabel) | Lulus di mysqld 8.4.7 bersama `smoke-test.sql` (8 constraint negatif) |
| [`../apps/web/`](../apps/web/README.md) | Portal 9 domain + News Center + API, Next.js 16 | 66 tes unit; e2e paritas 134/134 dan e2e admin 19/19 di memory serta MySQL 8.4 + Redis |
| [`../.github/workflows/`](../.github/workflows/ci.yml) | CI dan CodeQL | `actionlint` bersih |

# Lentera Today: Enterprise Multi-Tenant News Media Platform & Zero-Downtime Migration Suite (Projects 22)

[![Next.js](https://img.shields.io/badge/Next.js-16.3%2B-000000.svg?logo=next.js&logoColor=white)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19.2-61DAFB.svg?logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.6%2B-3178C6.svg?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4.0-38B2AC.svg?logo=tailwind-css&logoColor=white)](https://tailwindcss.com/)
[![MySQL](https://img.shields.io/badge/MySQL-8.4_LTS-4479A1.svg?logo=mysql&logoColor=white)](https://www.mysql.com/)
[![Redis](https://img.shields.io/badge/Redis-7.x%2B-DC382D.svg?logo=redis&logoColor=white)](https://redis.io/)
[![Cloudflare R2](https://img.shields.io/badge/Cloudflare_R2-Object_Storage-F38020.svg?logo=cloudflare&logoColor=white)](https://www.cloudflare.com/products/r2/)
[![Vitest](https://img.shields.io/badge/Vitest-5.0%2B-6E9F18.svg?logo=vitest&logoColor=white)](https://vitest.dev/)
[![License](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

Platform media berita online multi-tenant enterprise dan sistem migrasi zero-downtime berbasis **Next.js 16 (App Router, React 19, TypeScript)**, **MySQL 8.4 LTS**, **Redis**, dan **Cloudflare R2**. Melayani portal utama (`lenteratoday.com`) dan 8 portal edisi regional dari satu basis data terpadu dan satu basis kode monorepo berkinerja tinggi.

Sistem dirancang untuk memigrasikan ekosistem berita Lentera Media Group dari vendor cloud lama (8 database MySQL terpisah, 8 dashboard CMS terfragmentasi, hosting tertutup tanpa repositori kode sumber) ke arsitektur mandiri berstandar industri. Menjamin **integritas 84.800+ URL artikel aktif yang telah terindeks Google** melalui kontrak redirect kanonik 301 satu-langkah (*single-hop*), dilengkapi News Center editorial dengan proteksi 2FA TOTP (RFC 6238), slot iklan anti-CLS, serta toolchain audit migrasi mandiri (Gate 0 hingga Gate 5).

---

> [!WARNING]
> ### ⚠️ TINDAKAN OPERASIONAL MENDESAK (NON-TEKNIS)
> 1. **Dump vendor 15 Des 2026 belum aman untuk cutover**: ID artikel 2025 ke atas berbeda dengan situs live dan data berhenti di 9 Mar 2026. Minta dump produksi. Rincian: [`docs/VENDOR-DUMP-AUDIT.md`](./docs/VENDOR-DUMP-AUDIT.md). (Domain `lenteratoday.com` sudah diperpanjang sampai 8 Okt 2027, RDAP Verisign 11 Des 2026.)
> 2. **TTL Delegasi NS `.com` adalah 48 Jam**. Perubahan *nameserver* (NS) ke Cloudflare harus dieksekusi **minimal 7 hari sebelum hari cutover**, bukan di hari H, untuk mencegah propagasi parsial di berbagai ISP dunia. Rincian mitigasi: [`docs/05-TAHAP-3-TINDAKAN-NON-TEKNIS.md`](./docs/05-TAHAP-3-TINDAKAN-NON-TEKNIS.md).

---

## 📑 Daftar Isi (Table of Contents)

1. [Direktori Dokumentasi Proyek (`docs/`)](#-direktori-dokumentasi-proyek-docs)
2. [Ringkasan Masalah & Keputusan Arsitektur](#-ringkasan-masalah--keputusan-arsitektur)
3. [Arsitektur Sistem & Alur Migrasi (Mermaid)](#-arsitektur-sistem--alur-migrasi)
4. [Struktur Monorepo (Workspace)](#-struktur-monorepo-workspace)
5. [Panduan Memulai Cepat (Quick Start)](#-panduan-memulai-cepat-quick-start)
6. [Akun Akses Pengujian Siap Pakai (Seed Users)](#-akun-akses-pengujian-siap-pakai-seed-users)
7. [Spesifikasi Teknis & Toolchain Migrasi (`tools/`)](#-spesifikasi-teknis--toolchain-migrasi-tools)
8. [Matriks Verifikasi & Pengujian Mutu (Testing)](#-matriks-verifikasi--pengujian-mutu-testing)
9. [Author & Attribution](#-author--attribution)
10. [Lisensi (License)](#-lisensi-license)

---

## 📚 Direktori Dokumentasi Proyek (`docs/`)

Seluruh dokumentasi teknis, audit legal, skema basis data, spesifikasi API, protokol keamanan, dan runbook operasional dikompilasi secara terstruktur di folder [`docs/`](./docs/):

| Dokumen | Deskripsi |
| :--- | :--- |
| [📘 **docs/README.md**](./docs/README.md) | Panduan komprehensif indeks dokumen & peta navigasi teknis proyek. |
| [🏛️ **docs/01-ARSITEKTUR-REKOMENDASI.md**](./docs/01-ARSITEKTUR-REKOMENDASI.md) | Justifikasi komparasi proposal, penolakan over-engineering, & pemilihan Next.js 16 + MySQL 8.4. |
| [🧭 **docs/02-RENCANA-EKSEKUSI-DAN-MIGRASI.md**](./docs/02-RENCANA-EKSEKUSI-DAN-MIGRASI.md) | Blueprint tahapan migrasi Gate 0 hingga Gate 5, jalur data sah, & prosedur cutover DNS. |
| [👥 **docs/03-TIM-HARGA-DAN-AI.md**](./docs/03-TIM-HARGA-DAN-AI.md) | Struktur komposisi tim engineering, estimasi biaya infrastruktur, & batasan pemanfaatan AI. |
| [⚖️ **docs/04-RISIKO-LEGAL-DAN-KONTRAK.md**](./docs/04-RISIKO-LEGAL-DAN-KONTRAK.md) | Analisis celah draf Perjanjian Kerja Sama (PKS), klausul hak cipta data, & checklist legal. |
| [🚨 **docs/05-TAHAP-3-TINDAKAN-NON-TEKNIS.md**](./docs/05-TAHAP-3-TINDAKAN-NON-TEKNIS.md) | Prosedur non-teknis mendesak: penyelamatan domain kedaluwarsa 8 Okt 2026 & transfer akun GSC/GA. |
| [📋 **docs/PRD.md**](./docs/PRD.md) | Product Requirements Document: problem statement, persona pengguna, & acceptance criteria. |
| [📏 **docs/RULES.md**](./docs/RULES.md) | Aturan bisnis fundamental (BR-01 s.d. BR-05), gate approval criteria, & batasan sanitasi. |
| [📡 **docs/DOCUMENTATION.md**](./docs/DOCUMENTATION.md) | Metodologi riset (PICO framework), audit silang 23 klaim proposal, & verifikasi empiris. |
| [📐 **docs/ARCHITECTURE.md**](./docs/ARCHITECTURE.md) | Topologi arsitektur sistem, delegasi DNS Cloudflare, flow request, & isolasi multi-tenant. |
| [⚙️ **docs/TECHSTACKS.md**](./docs/TECHSTACKS.md) | Daftar pustaka dan versi stack terverifikasi per 25 September 2026. |
| [🗄️ **docs/DATABASE.md**](./docs/DATABASE.md) | Strategi basis data MySQL 8.4 LTS, pencegahan kegagalan impor, & pipeline ETL data vendor. |
| [📊 **docs/SCHEMA.md**](./docs/SCHEMA.md) | Skema relasional (18 tabel), indeks integritas, aturan canonical URL, & diagram relasi. |
| [🛡️ **docs/SECURITY.md**](./docs/SECURITY.md) | Proteksi keamanan: TOTP RFC 6238, mitigasi CSRF Double-Submit/Origin, & sandboxing HTML. |
| [💻 **docs/CODE_STYLE.md**](./docs/CODE_STYLE.md) | Konvensi penulisan TypeScript, standardisasi SQL query, & struktur branching Git. |
| [🎨 **docs/DESIGN_SYSTEM.md**](./docs/DESIGN_SYSTEM.md) | Token desain portal berita, tata letak slot iklan anti-CLS, & typography scale. |
| [👁️ **docs/DESIGN.md**](./docs/DESIGN.md) | Prinsip UX antarmuka portal publik multi-domain dan News Center editorial terpusat. |
| [🔌 **docs/API.md**](./docs/API.md) | Spesifikasi lengkap antarmuka HTTP publik, kontrak redirect kanonik, & API News Center `/api/v1`. |
| [🧪 **docs/TESTING.md**](./docs/TESTING.md) | Strategi pengujian multi-layer: 66 Vitest unit, 134 URL parity e2e, & 19 admin e2e checks. |
| [🔍 **docs/DEBUGGING.md**](./docs/DEBUGGING.md) | Runbook penanganan insiden: 404 URL lama, redirect loop, kegagalan migrasi media, & DNS stall. |
| [🤖 **docs/CLAUDE.md**](./docs/CLAUDE.md) | Panduan operasional dan instruksi alur kerja developer untuk Claude Code / Agentic AI. |
| [🧩 **docs/AGENTS.md**](./docs/AGENTS.md) | Batasan otorisasi, hak akses modifikasi kode, dan larangan intervensi agen cerdas. |
| [📝 **docs/templates/**](./docs/templates/) | Templat surat resmi permintaan data vendor & lembar checklist validasi Gate 0. |

---

## 💡 Ringkasan Masalah & Keputusan Arsitektur

### Masalah Sistem Lama
- **Fragmentasi 8 Basis Data & CMS**: Setiap domain regional berjalan pada instalasi MySQL terpisah. Teks disinkronkan manual dengan tombol "sync", sedangkan iklan dan logo mengharuskan login ke 8 panel berbeda.
- **Risiko Vendor Lock-In**: Kode sumber dan hosting dikuasai vendor pihak ketiga di Huawei Cloud tanpa akses repositori mandiri.
- **Kerapuhan Aset SEO (84.800+ URL)**: Sebanyak 84.800+ artikel telah terindeks Google. Migrasi yang mematahkan URL akan menghancurkan skor SEO dan portofolio bukti jangkauan ke mitra pemerintah daerah (Pemda).

### Keputusan Rekomendasi Inti
1. **Basis Data Tunggal Multi-Tenant (MySQL 8.4 LTS)**: Menggabungkan 8 database terpisah menjadi satu database terpadu dengan kolom referensi `tenant_id` dan tabel pemetaan publikasi multi-domain (`article_tenants`).
2. **Framework Next.js 16 (App Router) + TypeScript**: Menggantikan usulan PHP/Laravel monolitik untuk mendapatkan kapabilitas Server Components, routing berbasis header `Host` di `proxy.ts`, dan optimasi cache ISR.
3. **Kontrak URL Kanonik Satu Langkah (Single-Hop 301)**: Slug lama, URL tanpa slug, perbedaan huruf besar/kecil, atau trailing slash dinormalisasi langsung ke URL target kanonik dalam **tepat satu lompatan 301** (mencegah rantai redirect yang dihukum oleh algoritma Google).
4. **Penyimpanan Objek Cloudflare R2**: Seluruh aset media (`cdn.lentera.co`) dimigrasikan ke Cloudflare R2 dengan tanda tangan AWS SigV4, meniadakan biaya egress bandwidth.

---

## 🏛️ Arsitektur Sistem & Alur Migrasi

### 1. Topologi Layanan Runtime
```mermaid
flowchart TD
    User([Pembaca / Googlebot]) -->|Permintaan HTTP / HTTPS| CF[Cloudflare CDN / DNS Proxy]
    Admin([Redaksi / Wartawan]) -->|Akses Dashboard /api/v1| CF
    
    subgraph AppServer [Aplikasi Next.js 16 - Multi-Tenant Platform]
        Proxy[Proxy Middleware / Host Routing]
        PortalEngine[Portal Renderer: 1 Utama + 8 Regional]
        AdminEngine[News Center Editorial & 2FA TOTP]
        APIEngine[API Engine /api/v1 - RFC 9457]
    end
    
    CF --> Proxy
    Proxy --> PortalEngine
    Proxy --> AdminEngine
    Proxy --> APIEngine
    
    subgraph DataStorage [Infrastruktur Data Terpadu]
        MySQL[(MySQL 8.4 LTS - 18 Tabel Terelasi)]
        Redis[(Redis Cache - Query & Invalidation)]
        R2[(Cloudflare R2 - cdn.lentera.co Media)]
    end
    
    PortalEngine --> Redis
    PortalEngine --> MySQL
    AdminEngine --> MySQL
    AdminEngine --> R2
    APIEngine --> MySQL
```

### 2. Alur Tahapan Migrasi Zero-Downtime (Gates)
```mermaid
flowchart LR
    G0[Gate 0: Legal & Domain Audit] --> G1[Gate 1: Crawl 84k+ Sitemap Baseline]
    G1 --> G2[Gate 2: ETL Database & Sync R2 Media]
    G2 --> G3[Gate 3: Uji Paritas 100% URL Target]
    G3 --> G4[Gate 4: Cutover DNS Cloudflare]
    G4 --> G5[Gate 5: Verifikasi Post-Cutover & SEO]
```

---

## ⚡ Struktur Monorepo (Workspace)

```
Projects22/
├── .github/
│   └── workflows/
│       ├── ci.yml                 # Lint, Typecheck, Vitest, Build, Parity E2E, Admin E2E
│       └── codeql.yml             # Analisis keamanan kode statis otomatis GitHub CodeQL
├── apps/
│   └── web/                       # Aplikasi Utama Next.js 16 (App Router + React 19 + Tailwind v4)
│       ├── scripts/               # Harness pengujian E2E (e2e-parity.mjs, e2e-admin.mjs)
│       ├── src/
│       │   ├── app/               # Rute portal publik (site), admin dashboard, & endpoint /api/v1
│       │   ├── components/        # Komponen UI: News ticker, ad slots anti-CLS, editor artikel
│       │   ├── lib/               # Layer abstraksi data (MySQL, In-Memory, Redis cache, Auth, SigV4)
│       │   └── proxy.ts           # Gatekeeper kontrak URL kanonik 301 & routing multi-tenant
│       └── README.md              # Dokumentasi spesifik aplikasi web Next.js
├── db/
│   ├── schema.sql                 # Skema DDL resmi MySQL 8.4 LTS (18 tabel, index, foreign keys)
│   └── smoke-test.sql             # Skrip uji integritas relasional & constraint negatif DDL
├── docs/                          # 22 Dokumen Analisis Lengkap, Arsitektur, Regulasi & Runbook
│   ├── templates/                 # Templat surat legal serah terima vendor & checklist Gate 0
│   └── ...                        # Dokumen teknis komprehensif (PRD, API, Security, Testing, dll.)
├── tools/                         # Toolchain CLI Migrasi Data Mandiri (Node.js)
│   ├── lib/                       # Library pembantu: url-contract, sigv4 signer, HTTP client, sitemap
│   ├── media-copy/                # Sinkronisasi folder media lokal ke Cloudflare R2 via SigV4
│   ├── url-baseline/              # Web crawler sitemap untuk menyusun baseline URL terindeks
│   ├── url-parity/                # Mesin uji paritas otomatis 200/301 terhadap server target
│   └── test/                      # Pengujian unit & integrasi untuk toolchain migrasi (19 tes)
├── .gitignore                     # Aturan ignore file build, secret, dan dump data lokal
├── LICENSE                        # Lisensi resmi MIT
└── README.md                      # Dokumentasi utama proyek
```

---

## 🚀 Panduan Memulai Cepat (Quick Start)

### 1. Prasyarat Sistem
- **Node.js**: Versi `>= 20.10.0` (Direkomendasikan Node.js 22 LTS).
- **Package Manager**: npm atau pnpm.
- **Basis Data (Opsional untuk Dev)**: MySQL 8.4 LTS & Redis (Aplikasi otomatis fallback ke mode In-Memory jika env database tidak diisi).

### 2. Mode Pengembangan Instan (In-Memory Store)
Aplikasi dapat dijalankan secara instan tanpa perlu menyiapkan server MySQL atau Redis lokal:

```bash
# 1. Pindah ke direktori aplikasi web
cd apps/web

# 2. Instal seluruh dependensi proyek
npm install

# 3. Buat file konfigurasi lingkungan lokal dari templat
cp .env.example .env.local

# 4. Jalankan server pengembangan Next.js
npm run dev
```

Buka peramban (browser) Anda di:
- **Portal Utama**: [http://localhost:3000](http://localhost:3000) (Domain `lenteratoday.com`)
- **Portal Regional 3**: [http://regional-3.localhost:3000](http://regional-3.localhost:3000) (Domain edisi daerah)
- **News Center CMS**: [http://localhost:3000/admin](http://localhost:3000/admin)

### 3. Mode Produksi / Paritas Basis Data (MySQL 8.4 LTS + Redis)

Untuk menguji perilaku nyata basis data relasional dan cache:

```bash
# Inisialisasi basis data MySQL 8.4
mysql -u root -e "CREATE DATABASE lentera CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
mysql -u root lentera < ../../db/schema.sql

# Ekspor dan impor data seed contoh pengujian
npm run db:seed-sql && mysql -u root lentera < ../../db/seed.sql

# Jalankan server dengan koneksi basis data & Redis aktif
DATABASE_URL='mysql://root:password@127.0.0.1:3306/lentera' \
REDIS_URL='redis://127.0.0.1:6379' \
npm run dev
```

---

## 👥 Akun Akses Pengujian Siap Pakai (Seed Users)

Basis data contoh menyediakan akun bawaan untuk berbagai level wewenang (*Role-Based Access Control*).  
*Password bawaan untuk seluruh akun*: `lentera-dev-2026` (Dapat diubah via variabel `SEED_PASSWORD`).

| Email | Peran (Role) | Wajib 2FA (TOTP) | Hak Akses & Kemampuan |
| :--- | :--- | :---: | :--- |
| `admin@contoh.invalid` | **Admin** | Ya (Enrol saat login pertama) | Hak penuh: manajemen pengguna, konfigurasi slot iklan, penetapan domain tenant, dan mapping redirect URL lama. |
| `redaksi@contoh.invalid` | **Redaktur** | Ya (Enrol saat login pertama) | Manajemen editorial: review draf, publikasi ke multi-domain, pembekuan slug kanonik, penetapan kategori. |
| `kota@contoh.invalid` | **Wartawan** | Tidak | Penulisan artikel liputan wilayah kota; hanya dapat mengedit dan melihat draf berita miliknya sendiri. |
| `iklan@contoh.invalid` | **Iklan** | Tidak | Pengelolaan banner promosi, validasi dimensi slot iklan anti-CLS, dan pemantauan statistik klik iklan. |
| *(Tamu / Publik)* | **Visitor** | Tidak | Eksplorasi berita publik, pencarian artikel terindeks, feed reels video, dan sitemap XML. |

---

## 🛠️ Spesifikasi Teknis & Toolchain Migrasi (`tools/`)

Paket alat mandiri di folder `tools/` disiapkan untuk mengawal eksekusi migrasi dari hulu ke hilir:

### 1. `tools/url-baseline` (Gate 1 Baseline Crawler)
Merayapi (crawl) seluruh sitemap publik lama dari domain utama dan domain regional, mengekstrak ID lama dan canonical path ke format CSV terstandarisasi.
```bash
node tools/url-baseline/crawl.mjs --sitemap https://lenteratoday.com/sitemap.xml --out baseline.csv
```

### 2. `tools/url-parity` (Gate 3 Parity Checker)
Menguji daftar baseline URL terhadap server target Next.js baru. Memastikan tidak ada respons `404 Not Found` pada URL aktif lama serta memvalidasi kepatuhan aturan redirect 301 satu-langkah (*zero-hop chain*).
```bash
node tools/url-parity/check.mjs --baseline baseline.csv --target http://localhost:3000
```

### 3. `tools/media-copy` (Gate 2 R2 Asset Synchronizer)
Menyalin arsip gambar dan video hasil serah terima vendor lama ke Cloudflare R2 menggunakan penandatanganan AWS SigV4 mandiri. Mendukung *resumable upload*, verifikasi ETag/MD5, dan menghasilkan skrip SQL `media_assets`.
```bash
node tools/media-copy/copy.mjs --src /path/to/extracted/media --bucket lentera-media-prod --endpoint https://<account>.r2.cloudflarestorage.com
```

---

## 🧪 Matriks Verifikasi & Pengujian Mutu (Testing)

Seluruh lapisan kode telah dilengkapi dengan otomatisasi uji komprehensif:

```bash
# Jalankan seluruh rangkaian uji dalam sekali jalan (Lint, Typecheck, Unit Test, Build, E2E)
cd apps/web && npm run test:all
```

### Ringkasan Hasil Uji Terkini:
- **Unit Testing (Vitest)**: `66/66 Passed` (100%) — Menguji logika kriptografi scrypt/PBKDF2, TOTP generator, kontrak URL kanonik, sandboxing HTML, dan isolasi memori/MySQL store.
- **Migration Tools Unit & Integration Tests**: `19/19 Passed` (100%) — Verifikasi AWS SigV4 signing, parsing sitemap multi-tingkat, dan ETag mismatch detection.
- **E2E URL Parity Check**: `134/134 Passed` (100%) — 71 URL kanonik sitemap dan 63 variasi varian path lama (tanpa slug, salah huruf, trailing slash) teruji lulus.
- **E2E News Center Admin Suite**: `19/19 Passed` (100%) — Otentikasi 2FA TOTP, penolakan CSRF/Origin lintas situs, replikasi Idempotency-Key, serta pembekuan slug terbit teruji sempurna.
- **Keamanan CI/CD**: Terintegrasi dengan GitHub Actions, `actionlint`, Semgrep, dan GitHub CodeQL Static Analysis.

---

## 👨‍💻 Author & Attribution

- **Lead Architect & Developer**: Gerrard Sebastian (`sinitygsxy`)
- **Email**: `gerrardsebastiangege2005@gmail.com`
- **GitHub**: [@gerrardgs](https://github.com/gerrardgs)
- **Repository**: [https://github.com/gerrardgs/Projects22](https://github.com/gerrardgs/Projects22)

---

## 📄 Lisensi (License)

Proyek ini didistribusikan di bawah lisensi resmi **MIT License**. Lihat berkas [LICENSE](LICENSE) untuk informasi hak cipta dan ketentuan penggunaan lengkap.

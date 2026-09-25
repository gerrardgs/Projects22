# Lentera Web: Portal Multi-Domain dan News Center

Next.js 16 (App Router), React 19, Tailwind CSS 4, MySQL 8.4, Redis, Cloudflare R2.
Melayani 1 domain utama + 8 domain regional dari satu aplikasi dan satu database.
**Seluruh artikel bawaan adalah konten contoh fiktif.**

## Menjalankan

```bash
npm install
cp .env.example .env.local    # semua variabel opsional untuk pengembangan
npm run dev
```

| Alamat | Isi |
|---|---|
| http://localhost:3000 | Portal `lenteratoday.com` |
| http://regional-3.localhost:3000 | Portal edisi regional 3 (`regional-1` s.d. `regional-8`) |
| http://localhost:3000/admin | News Center |

Akun contoh (password bawaan `lentera-dev-2026`, ubah dengan `SEED_PASSWORD`):

| Email | Peran | 2FA |
|---|---|---|
| `admin@contoh.invalid` | admin | Wajib, didaftarkan saat login pertama |
| `redaksi@contoh.invalid` | redaktur | Wajib, didaftarkan saat login pertama |
| `kota@contoh.invalid` (dan 4 tim liputan lain) | wartawan | Tidak |
| `iklan@contoh.invalid` | iklan | Tidak |

Tanpa `DATABASE_URL`, data disimpan di memori proses (hilang saat restart). Dengan MySQL 8.4:

```bash
mysql -uroot -e "CREATE DATABASE lentera"
mysql -uroot lentera < ../../db/schema.sql
npm run db:seed-sql && mysql -uroot lentera < ../../db/seed.sql   # data contoh; jangan di produksi
DATABASE_URL='mysql://USER:PASS@127.0.0.1:3306/lentera' REDIS_URL='redis://127.0.0.1:6379' npm run dev
```

## Fitur

| Area | Isi |
|---|---|
| Portal | Beranda gaya portal berita (ticker, lead 3 kolom, Terpopuler, blok kanal, band reels, opini), artikel, reels, kanal, tag, pencarian, halaman statis, sitemap index, robots |
| Kontrak URL lama | `src/proxy.ts`: tenant per Host, host alias 301, slug/garis miring/huruf 301 satu langkah, `legacy_url_lookup`; `/upload/*` 301 ke media host; `/main/banner_ref/{id}` 302 ke pengiklan |
| News Center | Login + 2FA TOTP, dashboard, daftar artikel, editor (HTML + pratinjau tersandbox, sampul, video reels, tag, kategori tambahan, label AI), publikasi multi-domain dengan domain primer, iklan & slot per domain, redirect URL lama, pengguna |
| API | `/api/v1`, didokumentasikan di [docs/API.md](../../docs/API.md) |
| Keamanan | [docs/SECURITY.md](../../docs/SECURITY.md) bagian 3 |

## Tes

```bash
npm run test:all       # lint, typecheck, Vitest, build, e2e paritas URL + e2e News Center
```

Rincian dan hasil terakhir: [docs/TESTING.md](../../docs/TESTING.md).

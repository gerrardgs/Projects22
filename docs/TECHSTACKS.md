# Tech Stack

Versi di bawah dicek pada 25 Sep 2026. Pin versi mayor; perbarui minor/patch lewat pembaruan
dependensi rutin.

| Layer | Pilihan | Versi target | Status per 25 Sep 2026 | Catatan |
|---|---|---|---|---|
| Runtime | Node.js | 24 LTS | Active LTS sampai 20 Okt 2026, lalu maintenance; EOL 30 Apr 2028 | Node 26 menjadi LTS 28 Okt 2026; evaluasi naik setelah itu |
| Framework web | **Next.js (App Router) + TypeScript, final** | 16.3.6 | Stabil terbaru 16.3.6 (22 Sep 2026); rilis keamanan terjadwal 30 Sep 2026, wajib dipasang | Alasan dan perbandingan dengan Laravel: [01](01-ARSITEKTUR-REKOMENDASI.md) bagian 4.1 |
| Akses data | `mysql2` + SQL berparameter (dipakai prototipe) | 3.24.x | - | **Keputusan direvisi**: `db/schema.sql` sudah menjadi sumber kebenaran yang tervalidasi; Prisma 7 akan menduplikasi definisi skema. Prisma tetap opsi bila tim lebih produktif dengan ORM |
| Sanitasi HTML | `sanitize-html` | 2.17.x | - | Konten lama berupa HTML mentah (SECURITY.md bagian 3) |
| Unit test aplikasi | Vitest | 5.x | - | Butuh `@types/node` >= 22; proyek memakai 24 |
| Cache | Redis via `redis` (node-redis) | 6.2.x klien; server 8.x | Diuji dengan Redis 8.10.2 | Read-through, invalidasi berbasis versi per domain |
| Password hashing | `node:crypto` scrypt | N=2^17, r=8, p=1 | Parameter minimum OWASP | Tanpa dependensi tambahan |
| 2FA | TOTP (RFC 6238) di `node:crypto` | SHA-1, 6 digit, 30 detik | Diuji dengan vektor RFC 4226/6238 | Kompatibel dengan aplikasi autentikator umum |
| Upload media | Presigned URL SigV4 untuk R2 | - | Diuji byte-per-byte terhadap AWS SDK v3 | Tanpa AWS SDK di runtime |
| CI | GitHub Actions | `actions/checkout@v7`, `actions/setup-node@v7`, `codeql-action@v4` | Tag diverifikasi 25 Sep 2026; `actionlint` bersih | `.github/workflows/` |
| SAST | Semgrep OSS (`p/typescript`, `p/nodejs`, `p/secrets`) + CodeQL | - | 0 temuan setelah perbaikan | CodeQL butuh GitHub Advanced Security untuk repo privat |
| Database | MySQL | 8.4 LTS | 8.0 EOL 30 Apr 2026 | Tervalidasi dengan `db/schema.sql` di 8.4.7 |
| Media | Cloudflare R2 | - | Tanpa biaya egress; custom domain butuh zona di akun Cloudflare yang sama | `cdn.lentera.co` |
| DNS, TLS, WAF, redirect | Cloudflare | Free/Pro | - | Satu titik kontrol saat cutover |
| Styling | Tailwind CSS | 4.x | - | Sesuai pengalaman kandidat di transkrip |
| Monitoring | UptimeRobot atau Better Uptime + log platform | - | - | Cukup untuk tim kecil |
| Alat migrasi (repo ini) | Node.js tanpa dependensi | Node >= 24 | 9/9 tes lulus | `tools/` |
| React | React | 19.2.x | Terpasang otomatis oleh `create-next-app` 16.3.6 | - |

## Yang ditolak dan alasannya (ringkas)

| Kandidat | Alasan ditolak |
|---|---|
| PostgreSQL/TiDB | Ganti engine menambah risiko migrasi tanpa menyelesaikan masalah yang disebut; TiDB untuk skala terdistribusi jauh di atas ~85 ribu artikel |
| Redis + BullMQ sebagai broker | Publish ke domain lain adalah satu `INSERT` ke `article_tenants`, bukan pekerjaan asinkron |
| MySQL 8.0 | Sudah EOL |

## Sumber versi

[endoflife.date/nodejs](https://endoflife.date/nodejs) ·
[endoflife.date/nextjs](https://endoflife.date/nextjs) ·
[Vercel changelog, Next.js security releases](https://vercel.com/changelog/next-js-may-2026-security-release) ·
[Prisma ORM 7 upgrade guide](https://www.prisma.io/docs/guides/upgrade-prisma-orm/v7) ·
[endoflife.date/mysql](https://endoflife.date/mysql) ·
[Cloudflare R2 public buckets](https://developers.cloudflare.com/r2/buckets/public-buckets/)

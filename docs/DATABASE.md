# Database

Keputusan: **MySQL 8.4 LTS, satu database, shared schema multi-tenant**. Alasan pemilihan engine ada
di [01-ARSITEKTUR-REKOMENDASI.md](01-ARSITEKTUR-REKOMENDASI.md); kontrak kolom ada di
[SCHEMA.md](SCHEMA.md); DDL eksekusi ada di [`db/schema.sql`](../db/schema.sql).

## 1. Kenapa 8.4, bukan 8.0

MySQL 8.0 berakhir dukungan (termasuk patch keamanan) pada 30 April 2026. Seri 8.4 adalah rilis LTS
aktif, dengan dukungan diperkirakan sampai sekitar 2032. Membangun sistem baru di atas versi yang
sudah EOL bertentangan dengan tujuan proyek (keluar dari infrastruktur yang tidak terawat).

## 2. Perbedaan perilaku yang berdampak pada impor dump vendor

Nilai berikut diukur langsung dari `mysqld 8.4.7` default (25 Sep 2026), bukan diasumsikan:

| Aspek | Default 8.4 | Risiko saat impor dump lama (5.7/8.0) | Penanganan |
|---|---|---|---|
| Plugin `mysql_native_password` | `DISABLED` | Akun/klien lama yang memakai plugin ini gagal login | Buat user baru dengan `caching_sha2_password`; jangan impor tabel `mysql.*` dari vendor |
| `sql_mode` | `ONLY_FULL_GROUP_BY, STRICT_TRANS_TABLES, NO_ZERO_IN_DATE, NO_ZERO_DATE, ERROR_FOR_DIVISION_BY_ZERO, NO_ENGINE_SUBSTITUTION` | Nilai `0000-00-00` dan string kepanjangan yang dulu lolos akan ditolak | Impor dump mentah ke database *staging_raw* dengan `sql_mode=''`, lalu ETL ke skema baru dengan pembersihan eksplisit |
| Charset/collation server | `utf8mb4` / `utf8mb4_0900_ai_ci` | Dump lama sering `utf8` (utf8mb3) atau `latin1`; emoji dan karakter tertentu rusak bila salah konversi | Deteksi charset per kolom di dump; konversi terkontrol, verifikasi sampel judul berisi karakter non-ASCII |
| Collation perbandingan slug | `_ai_ci` tidak peka huruf besar | Slug `Headline` dan `headline` dianggap sama, padahal URL lama peka huruf | Kolom slug dan path memakai `utf8mb4_bin` (sudah di skema) |

## 3. Alur ETL (Gate 2 ke Gate 3)

1. **Terima** dump dari jalur A/B/C ([02](02-RENCANA-EKSEKUSI-DAN-MIGRASI.md) Gate 2). Catat hash SHA-256
   file dan tanggal terima.
2. **Muat mentah** ke `staging_raw` tanpa transformasi.
3. **Profil**: jumlah baris per tabel, rentang ID, jumlah artikel per domain, distribusi charset.
   Bandingkan jumlah artikel dengan hitungan baseline Gate 1 (estimasi sitemap ~84,8 ribu).
4. **Deduplikasi lintas 8 database**: karena sistem lama menyalin teks artikel ke tiap database,
   satu artikel bisa muncul di beberapa database. Kunci identitas harus ditetapkan setelah
   profiling (kandidat: ID artikel yang sama di URL tiap domain). Asumsi ini **belum
   terverifikasi** dan tidak boleh diputuskan sebelum dump dilihat.
5. **Transformasi** ke skema baru: `articles.id` = ID lama; satu baris `article_tenants` per domain
   tempat artikel tampil; `primary_tenant_id` = domain asal publikasi.
6. **Rekonsiliasi**: setiap URL baseline berstatus 200 harus punya baris yang bisa me-resolve-nya
   (`articles`, `categories`, `pages`, atau `legacy_url_lookup`). Selisih = daftar kerja, bukan
   diabaikan.
7. **Set `AUTO_INCREMENT`** di atas ID lama tertinggi supaya artikel baru tidak bertabrakan
   (diuji di [`db/smoke-test.sql`](../db/smoke-test.sql)).

## 4. Validasi yang sudah dijalankan

`db/schema.sql` dan `db/smoke-test.sql` dijalankan di instance sementara `mysqld 8.4.7`:
18 tabel terbentuk (per 25 Sep 2026, setelah penambahan autentikasi, tag, reels, banner); URL kanonik terbentuk benar; perbandingan slug peka huruf; lookup redirect via
hash SHA-256 bekerja; `AUTO_INCREMENT` melanjutkan dari 238025; delapan constraint negatif terbukti
menolak data salah. Aplikasi lulus e2e penuh di atas MySQL 8.4 dengan akun berhak DML saja. Cara mengulang ada di [CLAUDE.md](CLAUDE.md).

## 5. Operasional

- Backup harian logis (`mysqldump --single-transaction`) plus binlog untuk point-in-time recovery.
  Uji restore minimal bulanan; backup yang tidak pernah diuji restore tidak dihitung sebagai backup.
- Akun aplikasi terpisah dari akun migrasi. Akun aplikasi hanya `SELECT, INSERT, UPDATE, DELETE`
  (tanpa DDL); konfigurasi ini yang dipakai di e2e lokal dan CI.
- `db/seed.sql` (hasil `npm run db:seed-sql`) berisi data contoh dan akun pengembangan dengan
  password bawaan. **Jangan pernah dimuat ke produksi.**
- Redis hanya cache; kehilangan Redis tidak boleh menghilangkan data.

# Aturan Proyek

Aturan di bawah mengikat seluruh pihak yang mengerjakan proyek, termasuk agen AI. Bila ada
konflik dengan dokumen lain, aturan di sini menang kecuali diubah tertulis oleh penanggung jawab.

## 1. Aturan bisnis (dari BP-LNT-001)

| Kode | Aturan | Ditegakkan oleh |
|---|---|---|
| BR-01 | URL aktif lama tetap 200, atau tepat satu 301 ke kanonik. Tidak ada rantai, 307, atau 5xx | `url-contract.mjs`, `check.mjs` |
| BR-02 | ID artikel lama adalah kunci; URL kanonik beku setelah terbit | `articles.id`, slug `utf8mb4_bin` |
| BR-04 | Satu artikel disimpan sekali, tampil di banyak domain | `article_tenants` |
| BR-11 | Kerentanan bucket terbuka tidak diwariskan | Konfigurasi R2, [SECURITY.md](SECURITY.md) |
| BR-03, BR-05 s.d. BR-10 | Isi tidak tersedia di repo | Rujuk BP-LNT-001 asli; jangan ditebak |

## 2. Aturan gerbang

1. Tidak ada deploy ke produksi, perubahan DNS, atau akses ke data vendor sebelum Gate 0 lulus.
   Pembangunan dan pengujian di lokal/staging dengan data contoh boleh berjalan paralel (diputuskan
   pemilik proyek, 25 Sep 2026); risikonya kecil karena tidak menyentuh aset produksi.
2. Tidak ada cutover sebelum uji paritas 100% lulus pada baseline penuh.
3. Pilot domain regional lebih dulu; `lenteratoday.com` terakhir.
4. Pindah nameserver minimal 7 hari sebelum cutover, tidak di hari yang sama.
5. Server lama dimatikan hanya setelah trafik stabil, bukan otomatis di T+0.

## 2a. Aturan akses News Center

1. Admin dan redaktur wajib 2FA; tanpa 2FA, API menolak semua aksi selain login.
2. Hanya redaktur dan admin yang menerbitkan, mengubah domain tampil, atau menarik artikel.
3. Wartawan hanya melihat dan mengubah draf miliknya.
4. Slug dan domain primer artikel yang pernah terbit tidak bisa diubah (BR-02).
5. Akun pengembangan di `db/seed.sql` tidak boleh ada di produksi.

## 3. Aturan akses data

1. Jalur data sah hanya A (dump resmi vendor), B (ekspor dashboard sah atau lalu lintas sesi login
   sendiri), C (halaman publik).
2. Dilarang mengakses bucket lama yang terbuka, server, atau API vendor di luar sesi login sah.
3. Crawler hanya membaca sitemap dan halaman publik, dengan jeda antar-request (default 500 ms,
   concurrency 2) dan User-Agent yang jujur.
4. Setiap permintaan data ke vendor dicatat tanggal, isi, dan jawabannya (PKS Pasal 10(4)).

## 4. Aturan janji ke klien

Tidak pernah menjanjikan: ranking naik, nol penurunan trafik, atau nol downtime mutlak.

## 5. Aturan AI

1. AI tidak memegang keputusan di ETL, URL contract, dan runbook cutover.
2. Kode AI wajib review manusia dan pemindaian statis sebelum digabung.
3. Fitur AI redaksi ditunda sampai stabilisasi lulus.

## 6. Aturan penulisan dokumen

Bahasa Indonesia baku, nada akademis, tanpa em-dash, tanpa kata sifat hiperbolis. Setiap klaim
faktual menyebut sumber atau tanggal observasi. Klaim yang belum terverifikasi ditandai eksplisit.

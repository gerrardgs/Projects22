# Code Style

## JavaScript/TypeScript

- ES modules (`import`/`export`), Node.js >= 24. Aplikasi memakai TypeScript `strict: true`;
  alat di `tools/` memakai `.mjs` tanpa dependensi agar bisa dijalankan di mesin mana pun.
- Penamaan: `camelCase` untuk variabel/fungsi, `PascalCase` untuk tipe/komponen, `UPPER_SNAKE` untuk
  konstanta modul. Nama berkas `kebab-case`.
- Fungsi murni untuk logika keputusan (contoh: `resolve()` di URL contract tidak melakukan I/O;
  data masuk lewat parameter `lookup`). Ini membuat logika kritis bisa diuji tanpa database.
- Tidak menelan error diam-diam. Error jaringan dicatat di hasil (kolom `error`), bukan dibuang.
- Tes memakai `node:test` dan `node:assert/strict`. Tes kasus negatif wajib untuk logika kritis.
- Komentar menjelaskan *mengapa*, bukan *apa*. Rujuk kode aturan (BR-01) bila relevan.

## SQL

- Kata kunci huruf besar, identifier `snake_case`, tabel bentuk jamak.
- Setiap tabel `ENGINE=InnoDB`, `utf8mb4`, collation `utf8mb4_0900_ai_ci`; kolom yang dibandingkan
  persis dengan URL memakai `utf8mb4_bin`.
- Waktu `DATETIME(3)` dalam UTC: koneksi aplikasi wajib `SET time_zone = '+00:00'` karena default
  `CURRENT_TIMESTAMP` mengikuti zona waktu sesi. Konversi ke WIB hanya di lapisan tampilan.
- Aturan bisnis yang bisa ditegakkan database ditulis sebagai constraint (`CHECK`, `FOREIGN KEY`,
  `UNIQUE`), bukan hanya di aplikasi.
- Nama constraint berprefiks: `pk_`, `fk_`, `uq_`, `ix_`, `chk_`.

## Git

- Cabang `main` terlindungi; perubahan lewat pull request dengan minimal satu review.
- Pesan commit gaya Conventional Commits (`feat:`, `fix:`, `docs:`, `test:`, `chore:`).

## Dokumen

Bahasa Indonesia baku, tanpa em-dash, rentang angka ditulis dengan tanda hubung biasa (`8-12`).

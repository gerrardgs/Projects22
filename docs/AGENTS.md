# AGENTS.md

Spesifikasi untuk agen AI (Claude Code, Codex, Cursor, dan sejenisnya) yang bekerja di repositori
ini. Perintah build dan tes ada di [CLAUDE.md](CLAUDE.md).

## Peran yang diizinkan

| Area | Agen boleh | Agen tidak boleh |
|---|---|---|
| Portal publik, komponen UI, CRUD admin | Menulis draf kode dan tes | Menggabung tanpa review manusia |
| URL contract (`tools/lib/url-contract.mjs`) | Mengusulkan perubahan beserta tes | Mengubah perilaku 200/301/404 tanpa persetujuan penanggung jawab |
| ETL data vendor | Menulis skrip profil dan transformasi | Memutuskan kunci deduplikasi atau membuang baris tanpa persetujuan |
| Cutover dan DNS | Menyusun runbook | Mengubah record DNS atau registrar |
| Dokumen | Memperbarui dengan sumber | Menambah klaim tanpa sumber atau tanggal observasi |

## Larangan mutlak

1. Mengakses bucket lama yang terbuka, server, database, atau API vendor.
2. Menjalankan request massal ke domain produksi Lentera tanpa izin tertulis.
3. Menyimpan rahasia (kata sandi, token, kunci API) di repo.
4. Mengarang isi dokumen yang tidak tersedia (Lampiran A PKS, BR yang tidak tercatat, angka harga).

## Definisi selesai untuk perubahan kode

- Tes relevan ditambah dan `npm test` di `tools/` hijau.
- Untuk skema: `db/schema.sql` + `db/smoke-test.sql` lulus di MySQL 8.4.
- Tidak ada temuan kritis dari linter atau pemindaian statis.
- Ringkasan perubahan menyebut risiko terhadap BR-01, BR-02, BR-04.

## Gaya keluaran

Ikuti [CODE_STYLE.md](CODE_STYLE.md) untuk kode dan [RULES.md](RULES.md) bagian 6 untuk dokumen.

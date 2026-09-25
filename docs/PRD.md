# Product Requirements Document: Sistem Lentera Baru

## 1. Masalah

Lentera Media Group menjalankan beberapa domain berita (utama `lenteratoday.com`) di atas sistem
vendor tanpa akses kode sumber: 8 database tersalin manual lewat tombol "sync" (M-03), 8 dashboard
terpisah untuk iklan/logo, halaman lambat (M-04), bucket media terbuka (M-06), dan URL duplikat
akibat slug (M-07). Sekitar 83 ribu URL artikel terindeks menjadi bukti jangkauan ke mitra pemda,
sehingga migrasi tidak boleh mematahkan URL aktif.

## 2. Tujuan dan metrik

| Tujuan | Metrik | Target | Cara ukur |
|---|---|---|---|
| Preservasi URL | URL baseline 200 yang menjadi 404/5xx | 0 | `tools/url-parity/check.mjs` sebelum cutover; log 404 sesudahnya |
| Redirect bersih | URL yang butuh lebih dari satu redirect | 0 | Sama |
| Satu sumber data | Salinan teks artikel antar-database | 0 | Skema: `article_tenants` |
| Operasional admin | Dashboard yang harus dibuka untuk iklan/logo semua domain | 1 | Uji penerimaan |
| Kinerja | Core Web Vitals persentil 75: LCP, INP, CLS | LCP <= 2,5 s; INP <= 200 ms; CLS <= 0,1 | CrUX/Search Console |
| Trafik (dipantau, tidak dijamin) | Sesi organik 30 hari pasca-cutover vs baseline 90 hari | Dipantau; dasar bonus opsional >= 95% | GA4 + dataset Gate 1 |

## 3. Pengguna

| Peran | Kebutuhan utama |
|---|---|
| Pembaca | Artikel lama tetap bisa dibuka dari Google dan tautan lama; halaman cepat; iklan tidak menggeser konten |
| Wartawan | Input berita, unggah foto |
| Redaktur | Review, terbitkan, pilih domain tujuan dalam satu langkah |
| Admin iklan | Kelola slot iklan dan logo semua domain dari satu dashboard |
| Admin sistem | Kelola pengguna, peran, domain |

## 4. Kebutuhan fungsional

Kode modul M1-M9 merujuk Lampiran A draf PKS. Lampiran itu **tidak tersedia di repositori ini**,
sehingga pemetaan di bawah hanya memuat modul yang disebut eksplisit di dokumen yang ada. Sisanya
wajib diisi dari Lampiran A, bukan ditebak.

| ID | Kebutuhan | Sumber | Prioritas |
|---|---|---|---|
| F-01 | Portal publik multi-domain dengan pola URL lama (`/post/item/{id}/{slug}`, `/category/{id}/{Name}`, `/post/{id}/{Name}`) | M1, BR-01, BR-02 | Wajib |
| F-02 | Slug salah, tanpa slug, beda huruf: satu 301 ke kanonik | BR-01, M-07 | Wajib |
| F-03 | Publikasi satu artikel ke banyak domain tanpa salinan | BR-04, TB-02, M-03 | Wajib |
| F-04 | `rel=canonical` lintas domain ke domain primer | Turunan BR-04 (SEO) | Wajib |
| F-05 | Dashboard tunggal iklan dan logo per domain | Keluhan 8 dashboard | Wajib |
| F-06 | Slot iklan anti-CLS | Keluhan "iklan kepotong" | Wajib |
| F-07 | Tabel redirect untuk URL tak beraturan | Dokumen audit | Wajib |
| F-08 | Media di `cdn.lentera.co` dengan path identik, tanpa listing publik | M-06, BR-11 | Wajib |
| F-09 | Sitemap standar (`sitemapindex` + `urlset`), `lastmod` dari tanggal ubah nyata, `robots.txt` dengan direktif `Sitemap:` | Temuan observasi | Wajib |
| F-10 | Modul AI redaksi | M10, TB-07 | **Ditunda** sampai stabilisasi lulus |
| F-13 | Reels di `/reels/{id}/{slug}` dan `/post/item/{id}` | Observasi 25 Sep 2026 | Wajib |
| F-14 | Tautan klik iklan lama `/main/banner_ref/{id}` tetap hidup | Observasi 25 Sep 2026 | Wajib |
| F-15 | Gambar lama `/upload/*` di domain utama tetap tampil | Observasi 25 Sep 2026 | Wajib |
| F-16 | Autentikasi, peran, 2FA wajib untuk admin dan redaktur | SECURITY.md | Wajib |
| F-11 | Tanda keterbukaan konten berbantuan AI | Peraturan Dewan Pers 1/PERATURAN-DP/I/2025 | Wajib bila F-10 aktif |
| F-12 dst. | Modul M2-M9 lain | Lampiran A PKS | **Menunggu dokumen** |

## 5. Kebutuhan non-fungsional

- Keamanan: [SECURITY.md](SECURITY.md).
- Ketersediaan: monitor uptime tiap domain; target dinyatakan di PKS, bukan di dokumen ini.
- Kepemilikan: kode di repositori milik Lentera sejak hari pertama (PKS Pasal 6(2)(b)).

## 6. Di luar lingkup

Perbaikan sistem lama; sengketa domain bila domain atas nama vendor; jaminan peringkat Google.

## 7. Kriteria rilis

Gate 3 lulus (paritas 100%), checklist [SECURITY.md](SECURITY.md) bagian 6 lengkap, pilot domain
regional stabil minimal satu minggu sebelum `lenteratoday.com` dipindah.

## 8. Status implementasi (25 Sep 2026)

Jumlah domain ditetapkan: **1 domain utama + 8 domain regional** (nama domain regional belum diterima).

| ID | Status | Bukti |
|---|---|---|
| F-01, F-02, F-07 | Selesai | E2E paritas 134/134 di memory dan MySQL |
| F-03, F-04 | Selesai | E2E admin: terbit di `today` + `regional-1`, 404 di `regional-2`, canonical ke domain primer |
| F-05, F-06 | Selesai | `/admin/iklan`; slot wajib berukuran; CLS 0 di Lighthouse |
| F-08 | Selesai di aplikasi; konfigurasi R2 menunggu akun Cloudflare | Presign diuji terhadap AWS SDK |
| F-09 | Selesai | `sitemapindex` + `robots.txt` |
| F-11 | Selesai | Label dan kolom `ai_assisted` |
| F-13, F-14, F-15, F-16 | Selesai | E2E admin 19/19 |
| F-10 | Ditunda sesuai keputusan | - |
| F-12 dst. (M2-M9) | Menunggu Lampiran A PKS | - |

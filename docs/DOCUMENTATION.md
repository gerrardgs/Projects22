# Dokumentasi Metodologi, Bukti, dan Audit Kelayakan Informasi

Dokumen ini menjelaskan bagaimana isi folder `docs/` disusun dan diverifikasi. Tujuannya agar setiap
klaim bisa ditelusuri ke sumbernya dan dibedakan statusnya: terverifikasi, dikoreksi, atau belum
terverifikasi. Tanggal observasi seluruh data primer: **25 September 2026**.

## 1. Struktur penalaran: segitiga terbalik

Seluruh dokumen disusun dari konteks luas ke argumen spesifik:

1. **Konteks global**: migrasi situs berita multi-domain dari vendor tertutup ke sistem milik sendiri,
   dengan aset utama berupa ~83 ribu URL terindeks yang menjadi bukti jangkauan ke mitra pemda.
2. **Deteksi celah (gap)**: ketidaksesuaian antara asumsi dokumen sumber dan data yang bisa diamati
   langsung (DNS, sitemap, perilaku HTTP, siklus hidup versi perangkat lunak).
3. **Argumen terfokus**: keputusan teknis yang dipertahankan, dikoreksi, atau dieksekusi, masing-masing
   dengan bukti.

## 2. Kerangka PICO

PICO lazim dipakai di riset klinis; di sini diadaptasi untuk evaluasi intervensi rekayasa. Adaptasi
ini membatasi pertanyaan riset agar kriteria keberhasilan bisa diukur, bukan untuk mengklaim
kesetaraan dengan uji klinis.

| Unsur | Definisi operasional |
|---|---|
| **P**opulation | Seluruh URL publik jaringan Lentera (utama `lenteratoday.com`; estimasi ~84,8 ribu URL artikel dari sitemap) beserta pengguna redaksi dan iklan. Jumlah domain ditetapkan 25 Sep 2026: 1 utama + 8 regional. |
| **I**ntervention | Sistem baru satu database multi-tenant (MySQL 8.4 LTS), routing berbasis ID, media di R2 dengan hostname `cdn.lentera.co` tetap, cutover bergerbang. |
| **C**omparison | (a) Status quo vendor lama (8 database tersinkron manual); (b) proposal "Blueprint" (PostgreSQL/TiDB, message broker). |
| **O**utcome | Primer: 0 URL baseline berstatus 200 berubah menjadi 404/5xx; tiap URL menjawab 200 atau tepat satu 301. Sekunder: sesi organik 30 hari pasca-cutover dibanding baseline 90 hari; waktu kerja admin (1 dashboard vs 8); Core Web Vitals. |

## 3. Klasifikasi riset (4 dimensi)

| Dimensi | Klasifikasi proyek ini | Implikasi metodologis |
|---|---|---|
| Purpose | **Riset terapan (applied)**, berorientasi pemecahan masalah operasional, bukan pengembangan teori. | Validitas diukur dari apakah keputusan bisa dieksekusi dan diuji, bukan dari generalisasi. |
| Nature | **Evaluatif-deskriptif, metode campuran**: analisis dokumen (kualitatif) + pengukuran HTTP/DNS/sitemap (kuantitatif). | Temuan dokumen harus dikonfirmasi dengan observasi; bila bertentangan, observasi menang. |
| Time horizon | **Cross-sectional** untuk baseline (Gate 1, satu titik waktu); **longitudinal** untuk stabilisasi (Gate 5, 8-12 minggu). | Baseline wajib dibekukan (tanggal, metode) agar pembanding pasca-cutover sah. |
| Manipulation | **Non-eksperimental** pada tahap analisis; **kuasi-eksperimen pre-post tanpa kelompok kontrol** saat cutover. Pilot domain regional lebih dulu memberi pembanding bertahap (stepped rollout). | Perubahan trafik pasca-cutover tidak bisa diatribusikan murni ke migrasi, karena algoritma Google dan musim berita ikut berubah. Karena itu PKS Pasal 18 benar menolak jaminan trafik. |

## 4. Uji duplikasi dan konsistensi (via Consensus dan sumber primer)

Setiap klaim material diuji silang ke minimal satu sumber independen. Hasil:

| # | Klaim di dokumen sumber | Metode uji | Status | Tindak lanjut |
|---|---|---|---|---|
| 1 | ~83 ribu URL terindeks | Hitung entri sitemap publik | **Konsisten**: estimasi 839 x 101 + 82 = ~84,8 ribu URL `/post/item/` | Angka final tetap dari GSC + crawl penuh Gate 1 |
| 2 | Pola URL `/post/item/{id}/{slug}` | Observasi HTML dan sitemap | **Terverifikasi**. Ditemukan pula `/category/{id}/{Name}` dan `/post/{id}/{Name}` | Masuk URL contract di `tools/lib/url-contract.mjs` |
| 3 | M-07 duplikasi URL akibat slug salah | Request slug salah dan tanpa slug | **Terverifikasi sebagian**: 200 untuk slug apa pun, tetapi `rel=canonical` menunjuk URL benar | Sistem baru: 301 (lebih tegas) |
| 4 | Foto terpusat di `cdn.lentera.co` | DNS + HTML | **Terverifikasi**: CNAME ke CDN Huawei, path `/c/newscenter/news/{yymm}/...` | Syarat zona Cloudflare untuk R2 ditambahkan |
| 5 | Infrastruktur di Huawei Cloud | DNS NS dan header | **Terverifikasi**: NS `ns1.huaweicloud-dns.*`, origin `nginx/1.18.0 (Ubuntu)` | - |
| 6 | Turunkan TTL dari 24 jam ke 5 menit | `dig` ke server otoritatif | **Dikoreksi**: TTL A/CNAME sudah 300 detik. Hambatan nyata adalah NS di zona `.com` TTL 172800 detik | Gate 4 diurutkan ulang: pindah NS minimal T-7 hari |
| 7 | Pindah verifikasi GSC ke HTML file/meta tag | Dokumentasi Google Search Console | **Dikoreksi**: Domain property hanya bisa diverifikasi via DNS | Salin TXT ke zona baru sebelum pindah NS |
| 8 | "MySQL 8" | Kebijakan EOL Oracle | **Dikoreksi**: 8.0 EOL 30 April 2026; target 8.4 LTS | Skema divalidasi di 8.4.7 |
| 9 | R2 via CNAME biasa | Dokumentasi Cloudflare R2 | **Dikoreksi**: custom domain R2 mensyaratkan zona aktif di akun Cloudflare yang sama | Masuk Gate 4 langkah 0 |
| 10 | Peraturan Dewan Pers 1/PERATURAN-DP/I/2025 | JDIH Dewan Pers | **Terverifikasi**: pedoman penggunaan kecerdasan buatan dalam karya jurnalistik, berlaku 22 Januari 2025 | Kolom `ai_assisted` di skema |
| 11 | Pasal 36 UU 28/2014 (ciptaan pesanan) | Teks UU | **Konsisten** dengan rumusan "kecuali diperjanjikan lain" | Tetap butuh kontrak lama sebagai bukti |
| 12 | "AI menulis 60-80% kode dengan aman" | Consensus (literatur empiris) | **Tidak didukung bukti**: studi melaporkan 24-40% sampel kode AI mengandung CWE pada skenario tertentu [1][2][3] | Klaim diganti aturan review wajib |
| 13 | Skema shared database untuk multi-tenant | Consensus | **Layak dengan catatan**: studi melaporkan degradasi latensi shared schema di atas ~200 pengguna konkuren pada aplikasi enterprise [4]; beban portal berita dominan baca dan tercache di edge, sehingga temuan itu tidak langsung berlaku | Cache edge + indeks `(tenant_id, displayed_at)` |
| 14 | Redirect harus satu langkah | Consensus | **Didukung**: analisis 11 juta URI yang teredirect menemukan 50% berakhir error dan rantai redirect menimbulkan inefisiensi [5] | Uji paritas menolak rantai |
| 15 | Harga Rp45-110 juta (solo), Rp90-150 juta (2 orang), acuan INKINDO | Tidak ada data primer di repo | **Belum terverifikasi** | Tetap berstatus ilustrasi sampai invoice vendor dan nilai kontrak pemda tersedia |
| 16 | Definisi modul M1-M9, BR-03, BR-05 s.d. BR-10 | Dokumen sumber tidak ada di repo | **Tidak bisa diverifikasi** | Tidak dikarang ulang; PRD merujuk Lampiran A PKS |
| 17 | Pola URL yang harus dipertahankan hanya artikel, kanal, halaman | Observasi HTML beranda | **Tidak lengkap**: ada `/reels/{id}/{slug}?videoId=` (ID sama dengan `/post/item`, keduanya 200, self-canonical), `/main/banner_ref/{id}` (klik iklan), dan `/upload/...` di domain utama (28 rujukan di beranda) | Ketiganya masuk URL contract dan aplikasi |
| 18 | Kategori punya satu slug | Observasi | **Tidak**: `/category/37/EPaper` dan `/category/37/News-EPaper` sama-sama 200 | Slug non-kanonik 301 ke kanonik |
| 19 | Domain `lenteratoday.com` aman | RDAP Verisign | **Berisiko**: kedaluwarsa 8 Okt 2026 | Dokumen 05 butir 0 |
| 20 | Framework kondisional | Keputusan pemilik proyek | **Diputuskan**: Next.js 16 | Dokumen 01 bagian 4.1 |
| 21 | Jumlah domain regional (6, 7, atau 8) | Keputusan pemilik proyek | **Diputuskan**: 8 regional + 1 utama | Nama host masih dibutuhkan |
| 22 | Implementasi SigV4 buatan sendiri benar | Uji diferensial terhadap AWS SDK v3 | **Terverifikasi**: identik pada 6 vektor | Vektor dikunci di tes |
| 23 | Implementasi TOTP benar | Vektor resmi RFC 4226 dan RFC 6238 (diambil dari rfc-editor.org) | **Terverifikasi**: 16/16 | - |

### Rujukan literatur (hasil pencarian Consensus)

1. [Asleep at the Keyboard? Assessing the Security of GitHub Copilot's Code Contributions](https://consensus.app/papers/details/b6ba91c43ad65f46aee7476f278bcb57/?utm_source=claude_desktop) (Pearce dkk., 2022, IEEE S&P). Sekitar 40% dari 1.689 program rentan.
2. [Security Weaknesses of Copilot-Generated Code in GitHub Projects: An Empirical Study](https://consensus.app/papers/details/4bf3193c35485d8588030ed7309c6873/?utm_source=claude_desktop) (Fu dkk., 2023, ACM TOSEM). 29,5% snippet Python, 24,2% JavaScript.
3. [Security Vulnerabilities in AI-Generated Code: A Large-Scale Analysis of Public GitHub Repositories](https://consensus.app/papers/details/79f37d80ccba5cc88684d3e682cc6f56/?utm_source=claude_desktop) (Schreiber dkk., 2025, preprint). 87,9% file tanpa CWE teridentifikasi; TypeScript 2,5-7,1%.
4. [Data Tier Architectures for Enterprise SaaS: A Comparative Performance Study of Tenant Isolation Models](https://consensus.app/papers/details/3acbf43b1ff751cfa37dcbd2a321c72f/?utm_source=claude_desktop) (Shah, 2026).
5. [Not Here, Go There: Analyzing Redirection Patterns on the Web](https://consensus.app/papers/details/675ed975204e55b1bd946c5365b660ba/?utm_source=claude_desktop) (Garg dkk., 2025, ACM WebSci).

**Keterbatasan bukti**: literatur akademik tentang dampak migrasi situs terhadap trafik organik
sangat tipis; sebagian besar pengetahuan praktik berasal dari dokumentasi mesin pencari dan
laporan praktisi, bukan studi terkontrol. Karena itu target trafik diperlakukan sebagai hasil yang
dipantau, bukan dijanjikan.

### Rujukan teknis primer

- MySQL EOL: [endoflife.date/mysql](https://endoflife.date/mysql), [MySQL EOL notice](https://www.mysql.com/support/eol-notice.html)
- Cloudflare R2 public buckets dan custom domain: [developers.cloudflare.com/r2/buckets/public-buckets](https://developers.cloudflare.com/r2/buckets/public-buckets/)
- GSC verifikasi: [support.google.com/webmasters/answer/9008080](https://support.google.com/webmasters/answer/9008080?hl=en)
- Dewan Pers: [JDIH Dewan Pers, Peraturan 1/PERATURAN-DP/I/2025](https://jdih.dewanpers.or.id/dokumen/peraturan/peraturan-dewan-pers-nomor-1peraturan-dpi2025-tentang-pedoman-penggunaan-kecerdasan-buatan-da)
- Next.js: [endoflife.date/nextjs](https://endoflife.date/nextjs); Prisma 7: [Upgrade to Prisma ORM 7](https://www.prisma.io/docs/guides/upgrade-prisma-orm/v7); Node.js: [endoflife.date/nodejs](https://endoflife.date/nodejs)

## 5. Plausibility review (konsistensi logika antar-dokumen)

| Pemeriksaan | Hasil |
|---|---|
| Apakah kriteria sukses (0 URL 404/5xx) bisa diuji sebelum cutover? | Ya. `tools/url-parity/check.mjs` menjalankan seluruh baseline ke staging dan keluar dengan kode 1 bila ada satu kegagalan. |
| Apakah urutan gate bebas kontradiksi? | Setelah koreksi, ya. Sebelumnya Gate 4 mengasumsikan TTL 24 jam dan sekaligus pindah NS; dua hal itu bertentangan dengan data DNS riil. |
| Apakah pilihan MySQL konsisten dengan argumen "hindari risiko migrasi engine"? | Ya, dengan catatan: 5.7/8.0 ke 8.4 tetap migrasi versi (auth plugin, sql_mode, collation). Risiko ini jauh lebih kecil dari ganti engine, dan dicatat di DATABASE.md. |
| Apakah larangan akses bucket terbuka (M-06) konsisten dengan kebutuhan data? | Ya. Jalur A/B/C tidak memerlukan bucket mentah; crawler repo ini hanya membaca sitemap dan halaman publik. M-06 sengaja **tidak diuji**. |
| Apakah R2 + hostname tetap konsisten dengan lokasi DNS? | Tidak sebelum koreksi (zona di Huawei). Sesudah koreksi, NS `lentera.co` wajib pindah ke Cloudflare lebih dulu. |
| Apakah konten satu artikel di banyak domain aman bagi SEO? | Hanya bila tiap domain non-primer memasang `rel=canonical` ke domain primer. Kolom `articles.primary_tenant_id` ditambahkan untuk itu. |

## 6. Advice operational plan

| Minggu (indikatif) | Gate | Keluaran terukur | Penanggung jawab |
|---|---|---|---|
| 0-2 | Gate 0 | [templates/GATE-0-CHECKLIST.md](templates/GATE-0-CHECKLIST.md) terisi penuh; Lampiran D PKS terisi | Pemilik Lentera + penanggung jawab teknis |
| 0-2 (paralel) | Gate 2 jalur A | Surat [templates/SURAT-PERMINTAAN-DATA-VENDOR.md](templates/SURAT-PERMINTAAN-DATA-VENDOR.md) terkirim, tanggal tercatat | Pemilik Lentera |
| 1-2 | Gate 1 | `baseline.csv` penuh semua domain + ekspor GSC digabung; dibekukan dengan tanggal | Penanggung jawab teknis |
| 3-8 | Gate 3 | Staging lulus paritas 100%, `npm test` hijau tiap iterasi | Tim build |
| T-7 hari | Gate 4 langkah 0 | NS dipindah ke Cloudflare dengan record identik | Penanggung jawab teknis |
| T-0 | Gate 4 | Pilot domain regional dulu, lalu `lenteratoday.com` | Penanggung jawab teknis + QA siaga |
| T+0 s.d. T+12 minggu | Gate 5 | Laporan mingguan 404, indeks GSC, sesi organik vs baseline | QA/analis |

Jadwal di atas indikatif. Gate hanya lulus bila kriteria terpenuhi, bukan karena tanggal tiba.

## 7. Batas yang tidak bisa dieksekusi dari repositori ini

Hal berikut membutuhkan akses atau keputusan manusia dan **belum** dikerjakan: verifikasi kepemilikan
domain di registrar, akses admin GA4/GTM/GSC, pembacaan kontrak vendor lama, pengiriman surat ke
vendor, penandatanganan PKS, dan crawl baseline penuh (sekitar 85 ribu request; perlu persetujuan
pemilik situs dan jadwal di luar jam sibuk).

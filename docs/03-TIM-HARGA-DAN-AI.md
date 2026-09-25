# Tim, Harga, dan Batas Realistis AI/Vibe Coding

## 1. Komposisi tim yang saya rekomendasikan

Diskusi harga sebelumnya sudah memetakan opsi 1-5+ orang dengan cukup baik; saya tidak mengulang
tabelnya, tapi mengambil sikap tegas di titik yang sebelumnya dibiarkan sebagai "pilihan":

**Rekomendasi: 1 penanggung jawab teknis penuh waktu + 1 orang paruh waktu khusus QA/UAT di
Milestone MS-5-MS-6.** Bukan solo murni, bukan tim 3+ orang.

Alasannya:
- Solo murni punya *bus factor* 1 dan, lebih penting, menguji pekerjaan sendiri di tahap paling
  kritis (uji paritas URL sebelum cutover). Orang yang menulis kode migrasi cenderung tidak melihat
  celah di logika yang sama yang ia tulis sendiri; QA independen di titik ini murah (estimasi
  tambahan Rp5-10 juta) tapi menutup kelemahan terbesar kerja solo.
- Tim 3+ orang menambah overhead koordinasi (estimasi 20-35% dari total effort) untuk pekerjaan yang
  jalur paralelnya sendiri dibatasi hanya 3 jalur build (portal, redaksi/iklan, data/observability);
  orang keenam dan seterusnya menambah rapat, bukan kecepatan, dan cutover tetap harus dipegang
  1 orang (maksimal 2 untuk siaga) apa pun ukuran timnya.

Jika kandidat yang tersedia berstatus intern/fresh (seperti yang muncul di transkrip rapat, kandidat
dengan latar belakang analis data dan penulisan artikel, sedang belajar NextJS/TypeScript), sikap
saya: **boleh dilibatkan penuh di M1 (portal publik) dan komponen UI**, tapi **tiga area kritis wajib
tetap di bawah supervisi orang yang bertanggung jawab penuh**: pemetaan ETL migrasi data, aturan
redirect/URL contract, dan eksekusi cutover DNS. Ini bukan soal kepercayaan, tapi soal jenis
kesalahan di tiga area itu: diam-diam (silent), baru terlihat setelah trafik anjlok berminggu-minggu
kemudian, dan mahal diperbaiki setelah kejadian, beda sifat dari bug UI yang langsung kelihatan.

## 2. Harga

Saya tidak menghitung ulang dari nol karena perhitungan effort dan value-based pricing di sumber
sebelumnya (rentang Rp45-110 juta untuk solo, Rp90-150 juta untuk tim 2 orang, acuan INKINDO) sudah
memadai secara metodologi. Yang saya tambahkan adalah **cara memakainya secara bertanggung jawab**:

- Jangan sebut angka pasti ke klien sebelum dua data berikut didapat: **invoice vendor 6 bulan
  terakhir** (jadi dasar N1: penghematan biaya) dan **nilai kontrak tahunan dengan pemda/pengiklan**
  (jadi dasar N2: pendapatan yang diamankan). Tanpa dua angka ini, argumen "harga berbasis nilai"
  hanya ilustrasi, bukan angka yang bisa dipertanggungjawabkan ke klien.
- Struktur pembayaran per-milestone (bukan lump sum di depan) sudah tercermin dengan benar di
  Lampiran B draf PKS, pertahankan itu, karena ini juga melindungi Pihak Kedua bila vendor lama
  tidak kooperatif dan Gate 2 molor (Pasal 10 draf PKS sudah mengantisipasi ini dengan benar: risiko
  pihak ketiga bukan wanprestasi Pihak Kedua).
- Bonus keberhasilan pasca-cutover (mis. dicairkan bila sesi organik 30 hari pasca-cutover ≥95%
  baseline) adalah mekanisme yang baik untuk menyelaraskan insentif, tapi pastikan definisi
  "baseline" merujuk persis ke dataset Gate 1 di dokumen 2, bukan angka subjektif belakangan.

## 3. Batas realistis AI/vibe coding: posisi saya

Sikap saya sejalan dengan analisis di sumber sebelumnya, saya pertegas jadi satu aturan kerja:

**AI boleh menulis draf sebagian besar baris kode, tetapi tidak ada baris yang dianggap aman tanpa
review manusia dan pemindaian statis. AI tidak boleh menjadi pemegang keputusan di tiga area:
pemetaan data migrasi (ETL), aturan URL contract, dan runbook cutover.**

*Koreksi klaim sebelumnya*: angka "60-80% kode ditulis AI dengan aman" tidak punya dasar empiris
yang bisa dirujuk. Literatur empiris justru menunjukkan proporsi cacat keamanan yang material pada
kode hasil asisten AI: sekitar 40% dari 1.689 program pada skenario berisiko CWE Top-25 (Pearce dkk.,
IEEE S&P 2022), 29,5% snippet Python dan 24,2% snippet JavaScript di proyek GitHub (Fu dkk., ACM
TOSEM), dan 87,9% file tanpa CWE teridentifikasi pada studi berskala 7.703 file (Schreiber dkk.,
2025, preprint) dengan tingkat TypeScript 2,5-7,1%. Rentang antarstudi lebar karena metode berbeda,
tetapi arah temuannya konsisten: verifikasi wajib. Rujukan lengkap di
[DOCUMENTATION.md](DOCUMENTATION.md) bagian bukti. Bukan karena AI tidak mampu
menulis kodenya, AI bisa menulis skrip pembanding paritas URL, skrip ETL, bahkan skrip cutover.
Masalahnya di *verifikasi*: AI tidak tahu bentuk asli data vendor sebelum dilihat, tidak tahu mana
pola URL yang benar-benar dipakai Google untuk mengindeks Lentera secara spesifik, dan tidak
menanggung akibat bila cutover salah arah. Manusia yang menjalankan proyek ini yang harus menutup
celah verifikasi itu, dengan membaca dump data asli, menjalankan uji paritas terhadap baseline
riil (bukan asumsi), dan hadir langsung saat eksekusi cutover.

Implikasi praktis untuk perencanaan waktu: AI memangkas waktu *menulis* kode portal/CRUD secara
signifikan, tapi **tidak memangkas waktu Gate 1, 2, dan 4** di dokumen 02, tiga gate itu dibatasi
oleh ketersediaan data dari vendor dan proses verifikasi manusia, bukan oleh kecepatan mengetik.
Jangan mengiris estimasi waktu total proyek secara proporsional hanya karena memakai AI; potong
waktu di Gate 3 (build), pertahankan alokasi waktu penuh di Gate 1, 2, 4, 5.

## 4. Jika sumber daya benar-benar terbatas (solo + AI, tanpa QA tambahan)

Bila anggaran memang tidak memungkinkan QA paruh waktu, mitigasi minimum yang wajib dilakukan solo
developer (tidak bisa dilewati, ini pengganti murah untuk *code review* pihak kedua):

1. Simpan kode di repositori milik Lentera sejak hari pertama (bukan diserahkan di akhir), ini
   juga sudah jadi kewajiban kontraktual di draf PKS Pasal 6(2)(b).
2. Jalankan uji paritas URL sebagai skrip otomatis yang dijalankan ulang di setiap iterasi build,
   bukan sekali di akhir, supaya regresi (URL yang tadinya lolos lalu rusak lagi karena perubahan
   lain) langsung ketahuan.
3. Lakukan migrasi bertahap per domain berisiko rendah dulu (domain regional kecil), baru sentuh
   `lenteratoday.com`, ini juga sudah benar tercermin sebagai Gate "pilot domain" di BP-LNT-001
   tahap 9, pertahankan urutan itu, jangan langsung ke domain utama sebagai uji coba pertama.

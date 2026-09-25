# Rencana Eksekusi & Migrasi: Berbasis Gerbang (Gate), Bukan Tanggal

Prinsip urutan kerja di bawah saya pertahankan dari respons "Prinsip 5" karena ini keputusan yang
benar untuk proyek dengan ketergantungan pihak ketiga tinggi (vendor lama, registrar, Google): **tiap
tahap punya kriteria lulus yang harus dipenuhi sebelum lanjut, bukan dikejar berdasarkan kalender.**
Ini juga konsisten dengan Lampiran B draf PKS ("jadwal adalah perkiraan, disesuaikan tertulis bila
terjadi keterlambatan pihak ketiga").

## Gate 0: Tata Kelola (wajib selesai sebelum deploy produksi, perubahan DNS, atau akses data vendor)

*Revisi 25 Sep 2026*: atas keputusan pemilik proyek, pembangunan dan pengujian dengan data contoh
berjalan paralel dengan Gate 0. Yang tetap diblokir Gate 0 adalah semua tindakan yang menyentuh
aset produksi.

Tanpa ini, seluruh proyek dibangun di atas asumsi yang bisa runtuh kapan saja:

1. Konfirmasi pemegang akun registrar `lenteratoday.com`, `lentera.co`, dan domain regional:
   email mana yang terdaftar, apakah bisa diakses Lentera sekarang.
2. Konfirmasi siapa admin akun GTM, GA4, dan Google Search Console. **Perhatian khusus (dikoreksi)**:
   jika GSC memakai *Domain property*, verifikasinya **hanya** bisa lewat DNS (TXT/CNAME); metode
   HTML file/meta tag hanya berlaku untuk *URL-prefix property*. Mitigasi yang benar: (a) salin
   record TXT `google-site-verification` ke zona Cloudflare **sebelum** nameserver dipindah, sehingga
   verifikasi tidak pernah putus; (b) tambahkan URL-prefix property `https://lenteratoday.com/`
   dengan meta tag sebagai cadangan akses. Nameserver saat ini (observasi 25 Sep 2026):
   `ns1.huaweicloud-dns.{com,net,org,cn}` untuk `lenteratoday.com` dan `lentera.co`.
3. Baca ulang kontrak dengan vendor lama: klausul kepemilikan data, kewajiban serah terima saat
   pemutusan, dan hak cipta kode. Ini menentukan apakah Lentera punya dasar hukum meminta backup
   (lihat dokumen 4 untuk detail Pasal 36 UU 28/2014).
4. Inventaris final jumlah domain regional yang sebenarnya, transkrip sendiri tidak konsisten
   (disebut 6, 7, dan 8 di titik berbeda). Ini harus jadi angka pasti sebelum skema `tenants`
   dirancang.

**Kriteria lulus Gate 0**: domain dan akses analitik dikuasai/terverifikasi milik Lentera; isi
kontrak vendor lama dipahami; daftar domain regional final.

## Gate 1: Baseline

Crawl seluruh `sitemap.xml` ditambah ekspor daftar URL dari Google Search Console (GSC punya data
URL yang mungkin tidak ada di sitemap tapi masih terindeks). Simpan untuk tiap URL: status code
saat ini, apakah 200/301/307/404/500, dan metrik trafik 90 hari terakhir per URL/domain sebagai
angka baseline pembanding pasca-migrasi.

**Temuan struktur sitemap (observasi 25 Sep 2026, perlu diperhitungkan crawler)**:
`/sitemap.xml` berbentuk `<urlset>` yang berisi 1 beranda, 23 kategori, `/post`, beberapa halaman,
**dan 840 tautan anak `sitemap-post-N.xml` yang dicantumkan sebagai `<url>`, bukan `<sitemapindex>`**.
Ini menyimpang dari protokol sitemaps.org. Tiap file anak mengulang 25 URL non-artikel dan memuat
sekitar 101 URL `/post/item/`. Estimasi total artikel: 839 x 101 + 82 = ~84,8 ribu, konsisten dengan
angka ~83 ribu di transkrip. `lastmod` seluruh entri bernilai waktu request (dinamis), sehingga
tidak bisa dipakai sebagai tanggal terbit. `robots.txt` kosong (HTTP 200, tanpa direktif `Sitemap:`).
Crawler baseline di `tools/url-baseline/` sudah menangani bentuk tak standar ini dan melakukan
deduplikasi.

**Kriteria lulus**: dataset baseline URL + metrik tersimpan, dan bisa dipakai sebagai daftar uji
otomatis nanti (BR-01: 0 URL aktif berubah jadi 404/5xx adalah kriteria keberhasilan akhir).

## Gate 2: Akuisisi Data (jalur yang sah, urut prioritas)

Ini titik paling sensitif secara hukum di seluruh proyek. Catatan penyusun asli sudah benar dan saya
pertahankan tegas:

1. **Jalur A (prioritas, satu-satunya jalur "bersih tanpa syarat")**: minta salinan resmi dump
   database (`.sql`/`.sql.gz`) dan folder media ke vendor, dengan alasan formal (audit
   kepatuhan/disaster recovery plan). Ini konsisten dengan draf PKS Pasal 5(2)(c): "PIHAK PERTAMA
   berkewajiban mengupayakan perolehan salinan Data dari Vendor Lama secara sah."
2. **Jalur B**: ekspor lewat fitur bawaan dashboard admin yang sah (bila ada), atau membaca payload
   JSON yang memang dikirim browser ke API saat tombol sync ditekan, ini bukan hacking, ini
   observasi lalu lintas dari sesi login sah milik sendiri.
3. **Jalur C (cadangan, bukan jalur utama)**: crawler yang memetakan halaman publik situs sendiri
   (`sitemap.xml`, HTML artikel yang memang bisa diakses siapa pun). Ini sah karena mengambil
   informasi yang memang dipublikasikan.

**Yang eksplisit saya larang, sama seperti catatan penyusun asli**: memanfaatkan bucket media yang
listing-nya terbuka publik (temuan M-06) untuk menarik data secara massal tanpa otorisasi, atau
mengakses server/API vendor di luar sesi login yang sah. Fakta bahwa sesuatu *bisa* diakses (bucket
terbuka) tidak berarti mengaksesnya *legal*, ini berpotensi masuk ranah UU ITE soal akses sistem
elektronik tanpa hak, dan justru bisa jadi alasan vendor mempercepat pemutusan akses sepihak, kontra-
produktif terhadap tujuan proyek. Jalur C hanya untuk halaman yang **memang publik dan dimaksudkan
untuk diakses umum** (yaitu halaman artikel itu sendiri), bukan untuk isi bucket storage mentah.

**Kriteria lulus**: dump data (atau hasil crawl publik sebagai fallback) tervalidasi jumlahnya
terhadap baseline Gate 1.

**Alat yang sudah siap**: `tools/media-copy` menyalin folder media hasil serah terima ke R2 dengan
key identik dan memverifikasi setiap objek. Dua sumber media wajib disalin: isi bucket
`cdn.lentera.co` dan folder `/upload/` di server domain utama (observasi 25 Sep 2026: logo dan
poster reels dilayani dari `https://lenteratoday.com/upload/...`), yang terakhir dengan `--prefix upload/`.

## Gate 3: Pembangunan

Bangun M1-M9 (lihat Lampiran A draf PKS untuk definisi tiap modul) di staging, memakai data hasil
Gate 2. Jalankan uji paritas URL otomatis terhadap seluruh daftar baseline, bukan sampel, seluruh
daftar. Ini satu-satunya cara memverifikasi klaim "0 URL error" sebelum cutover, bukan sesudahnya.

**Kriteria lulus**: 100% URL baseline yang tadinya 200 sekarang menjawab 200 (kanonik identik) atau
301 satu langkah ke kanonik; 0 berubah jadi 404/5xx.

## Gate 4: Cutover (protokol zero-downtime dari dokumen audit, urutan DNS dikoreksi)

**Koreksi berbasis data DNS riil (25 Sep 2026)**: TTL A-record `lenteratoday.com` dan CNAME
`cdn.lentera.co` di server otoritatif Huawei **sudah 300 detik**, bukan 24 jam seperti asumsi
dokumen audit. Hambatan propagasi yang sebenarnya adalah **delegasi NS di zona induk `.com`
bernilai TTL 172800 detik (48 jam)**, yang ditetapkan registry dan tidak bisa diturunkan pemilik
domain. Konsekuensinya, pindah nameserver dan pindah server **tidak boleh dilakukan di hari yang
sama**. Urutan yang benar:

0. **Minimal T-7 hari**: buat zona di Cloudflare, salin **seluruh** record dari Huawei secara
   identik (masih menunjuk server lama, termasuk TXT verifikasi GSC dan MX email), lalu ganti
   nameserver di registrar. Selama 48 jam kedua set nameserver menjawab jawaban yang sama, jadi tidak
   ada dampak ke pengunjung. Ini juga prasyarat custom domain R2 untuk `cdn.lentera.co`.
1. **T-72 s.d. T-24 jam**: pastikan TTL record yang akan diubah 300 detik atau kurang di zona
   Cloudflare; siapkan sertifikat edge untuk seluruh hostname (termasuk `www.`).
2. **T-2 jam**: sinkronisasi delta, tangkap artikel yang terbit di detik-detik terakhir sebelum
   cutover agar tidak hilang.
3. **T-0**: ubah record di Cloudflare ke origin baru. Rollback cukup dengan mengembalikan record
   ke IP lama (efektif dalam hitungan menit karena TTL rendah). Zona Huawei **tetap dibiarkan aktif**
   dan disinkronkan sampai T+14 hari untuk resolver yang masih menyimpan delegasi lama.
4. **T+24 jam**: pantau log 404 dan analitik real-time. Server lama baru dimatikan setelah trafik
   stabil 100%, bukan otomatis di T+0.

**Kriteria lulus**: trafik dan status indeks stabil, log 404 dalam 24 jam pertama mendekati nol.

## Gate 5: Stabilisasi

Pemantauan longitudinal 8-12 minggu (BP-LNT-001 kriteria "metrik kembali ke rentang baseline").
**Jangan janjikan target waktu pasti untuk pemulihan trafik**, ini konsisten dengan batasan
tanggung jawab di draf PKS Pasal 18: tidak ada jaminan peringkat Google atau nol penurunan trafik,
karena keduanya ditentukan pihak ketiga (algoritma Google), bukan kualitas migrasi semata. Fluktuasi
sementara adalah hal wajar, bukan tanda kegagalan proyek, selama kriteria Gate 3 terpenuhi.

## Yang secara eksplisit tidak bisa dijanjikan ke klien (ulangi ke Lentera, tertulis)

- Ranking Google dijamin naik.
- Nol penurunan trafik.
- Migrasi 100% tanpa downtime yang bisa dipastikan sejak awal (target ya, jaminan mutlak tidak).

Menyampaikan ini secara eksplisit dan tertulis sebelum proyek dimulai melindungi kedua pihak dan
sudah tercermin dengan benar di draf pesan ke klien pada sumber sebelumnya, pertahankan nada itu.

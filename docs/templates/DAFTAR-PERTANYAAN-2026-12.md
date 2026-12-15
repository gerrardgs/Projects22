# Daftar Pertanyaan untuk Vendor Lama dan Tim Lentera (Desember 2026)

Disusun dari seluruh temuan sampai 15 Des 2026: audit dump `jw_blog`/`jw_blog_category`, uji end-to-end
75.715 artikel, perbandingan dengan situs live, dan permintaan tim Lentera (aset terpusat, iklan per domain).
Rincian teknis: [VENDOR-DUMP-AUDIT.md](../VENDOR-DUMP-AUDIT.md). Draf chat siap kirim ke vendor:
[CHAT-VENDOR-2026-12.md](CHAT-VENDOR-2026-12.md).

Tanda prioritas:
- **[WAJIB]** harus ada sebelum pindah sistem. Tanpa ini, link lama rusak atau data hilang.
- **[PENTING]** dibutuhkan supaya fitur sama seperti sistem lama.
- **[BISA MENYUSUL]** boleh dijawab setelah sistem baru jalan.

---

## A. Untuk vendor lama (Mas Victor)

### A1. Data database

| No | Yang diminta | Kenapa perlu | Prioritas |
|---|---|---|---|
| 1 | Dump `jw_blog` dan `jw_blog_category` **langsung dari server produksi**, sampai tanggal terbaru | File kemarin berhenti di 9 Maret 2026, dan ID artikel sejak April 2025 berbeda dengan website. Kalau dipakai, link artikel 2025 ke atas membuka artikel yang salah | WAJIB |
| 2 | Kesediaan mengirim **dump terakhir (delta) beberapa jam sebelum hari pindah** | Artikel yang terbit di hari-hari terakhir tidak boleh hilang | WAJIB |
| 3 | Tabel galeri foto/video artikel (pengganti kode `[image_1]`, `[video_1]`) | 310 artikel 2024 sampai 2026 kehilangan foto galeri tanpa tabel ini | PENTING |
| 4 | Tabel penulis/user, cukup ID dan nama (tanpa password, tanpa email) | Nama penulis artikel lama tetap tampil | PENTING |
| 5 | Tabel banner/iklan beserta link tujuannya (`/main/banner_ref/...`) | Banner yang sedang tayang dan link kliknya tidak putus | PENTING |
| 6 | Tabel halaman statis dan reels/video (jika terpisah) | Halaman seperti About Us dan video tetap ada | PENTING |
| 7 | Tabel News Center dan penghubung artikel ke portal regional (`blog_shift_id`) | Supaya pembagian artikel pusat ke cabang sama seperti sekarang | PENTING |
| 8 | Database portal regional (kalau tiap domain punya database sendiri) | Artikel cabang ikut pindah | WAJIB (kalau ada) |

### A2. File media

| No | Yang diminta | Kenapa perlu | Prioritas |
|---|---|---|---|
| 9 | Isi bucket `cdn.lentera.co` (folder `c/newscenter`, termasuk `high-res` dan `circlegallery`), struktur folder sama persis | Semua foto artikel ada di sini | WAJIB |
| 10 | Folder `/upload/` di server lenteratoday.com (logo, sekitar 1.570 PDF e-paper, sekitar 110 video MP4) | E-paper dan video lama tetap bisa dibuka | WAJIB |
| 11 | Folder `wp-content/uploads` sisa WordPress | Sekitar 1.300 artikel lama memakai foto dari sini | PENTING |
| 12 | Nilai SHA-256 tiap file, dikirim lewat link unduh (Google Drive atau sejenisnya) | Memastikan file sampai utuh | PENTING |

### A3. Konfigurasi server dan domain

| No | Yang ditanyakan | Kenapa perlu | Prioritas |
|---|---|---|---|
| 13 | Ekspor semua record DNS `lenteratoday.com` dan `lentera.co` (Huawei Cloud DNS), termasuk MX email dan TXT verifikasi Google | Email kantor dan verifikasi Google tidak putus saat DNS dipindah | WAJIB |
| 14 | Akun Huawei Cloud (DNS, CDN, bucket) atas nama siapa? | Menentukan siapa yang berhak memindahkan dan menutup layanan | WAJIB |
| 15 | Aturan redirect di nginx (WordPress lama, `wp-content`, `/main/banner_ref/`, `/main/change_language/`) | Link lama yang sekarang dialihkan tetap berfungsi | WAJIB |
| 16 | Sampai kapan server lama tetap hidup, dan apakah bisa berjalan berdampingan selama masa pindah | Rencana pindah tanpa website mati | WAJIB |
| 17 | Pengaturan CDN `cdn.lentera.co`: aturan cache, cara membuat versi `high-res` | Kualitas dan kecepatan gambar tetap sama | BISA MENYUSUL |
| 18 | Daftar file sitemap yang aktif; kenapa `sitemap-post-N.xml` sekarang 403 | Kalau Googlebot ikut terblokir, indeks Google terganggu | PENTING |

### A4. Cara kerja sistem lama

| No | Pertanyaan | Kenapa perlu | Prioritas |
|---|---|---|---|
| 19 | Jam di database WIB atau UTC? | Kalau salah, semua jam terbit bergeser 7 jam | WAJIB |
| 20 | "Terpopuler" dihitung dari periode berapa lama? "Headline" dan "Trending" dipilih redaksi atau otomatis? | Isi beranda sama dengan sekarang | PENTING |
| 21 | Arti kolom `blog_featured`, `blog_shortcut`, `blog_calendar_type`, `blog_html_template_id`, `bloc_shortcut`, dan kode `[image_N]`/`[video_N]` | Tidak ada perilaku lama yang terlewat | PENTING |
| 22 | Ada proses terjadwal (cron)? Misalnya terbit terjadwal, upload e-paper harian, pembuatan sitemap | Proses otomatis ikut dibuat ulang | PENTING |
| 23 | Ada berapa portal regional, apa saja domainnya, dan pakai database sendiri-sendiri atau satu? | Menentukan jumlah domain di sistem baru | WAJIB |
| 24 | Kode iklan (AdSense/Google Ad Manager/lainnya) yang dipasang di template, per domain | Pendapatan iklan tiap domain tidak berhenti | WAJIB |
| 25 | URL pencarian di website lama | `/search?q=` menjawab 404, link pencarian lama perlu dialihkan | BISA MENYUSUL |

Jangan diminta lewat chat: password, access key, atau akses server. Kalau vendor menawarkan access key, minta
yang read-only, dan hanya bila akunnya milik Lentera.

---

## B. Untuk tim Lentera (internal)

### B1. Akun dan kepemilikan

| No | Pertanyaan | Kenapa perlu | Prioritas |
|---|---|---|---|
| 1 | Siapa yang memegang akun registrar `lenteratoday.com` (Rumahweb) dan `lentera.co` (GoDaddy)? Status `clientUpdateProhibited` di `lentera.co` harus dibuka sebelum ganti nameserver | Tanpa akses registrar, DNS tidak bisa dipindah | WAJIB |
| 2 | Daftar final domain cabang (6, 7, atau 8), beserta nama, tagline, dan logo tiap cabang | Setiap domain tampil dengan identitasnya sendiri | WAJIB |
| 3 | Akun AdSense `pub-7789735954443412` milik siapa? Apakah tiap cabang punya akun atau publisher ID sendiri? | `ads.txt` dan iklan tiap domain harus benar, kalau tidak iklan bisa berhenti dibayar | WAJIB |
| 4 | Siapa admin Google Analytics (GA4), Tag Manager, dan Search Console tiap domain? Mohon ekspor daftar halaman terindeks dari Search Console | Statistik tidak terputus, dan daftar URL dari Search Console menggantikan sitemap yang sekarang diblokir | WAJIB |
| 5 | Siapa yang membuat dan membayar akun Cloudflare (DNS, CDN, penyimpanan gambar R2) dan hosting aplikasi baru? | Akun harus atas nama Lentera, bukan pribadi | WAJIB |

### B2. Kontrak dan legal

| No | Pertanyaan | Kenapa perlu | Prioritas |
|---|---|---|---|
| 6 | Isi kontrak dengan vendor lama: siapa pemilik data, kewajiban serah terima, tanggal kontrak berakhir | Dasar resmi meminta data; kalau vendor menolak, ada pegangan | WAJIB |
| 7 | Siapa yang menandatangani surat resmi permintaan data atas nama Lentera? | Permintaan lewat chat sebaiknya diikuti surat resmi ([templat](SURAT-PERMINTAAN-DATA-VENDOR.md)) | PENTING |

### B3. Iklan per domain (permintaan baru: tiap Lentera beda semua)

| No | Pertanyaan | Kenapa perlu | Prioritas |
|---|---|---|---|
| 8 | Untuk **tiap domain** (pusat dan tiap cabang): posisi iklan mana saja yang mau dipakai? Contoh: atas beranda, di tengah artikel, samping artikel, bawah halaman, versi HP | Setiap domain punya susunan ruang iklan sendiri | WAJIB |
| 9 | Ukuran tiap posisi (misalnya 728x90, 300x250, 970x250) | Ruang iklan dipesan sejak awal supaya halaman tidak "loncat" | PENTING |
| 10 | Tiap posisi diisi banner pesanan langsung (gambar + link), Google AdSense/Ad Manager, atau keduanya? | Menentukan cara pasang dan keamanannya | WAJIB |
| 11 | Siapa pengelola iklan di tiap domain? Apakah tim iklan cabang hanya boleh mengatur domainnya sendiri? | Hak akses peran "iklan" dibatasi per domain | WAJIB |
| 12 | Kalau posisi di cabang kosong (belum laku), tampilkan apa? Kosong, iklan rumah cabang itu, atau AdSense? Iklan pusat tidak boleh ikut tampil, benar? | Sesuai arahan "berbeda semua" | PENTING |

### B4. Aset gambar terpusat

| No | Pertanyaan | Kenapa perlu | Prioritas |
|---|---|---|---|
| 13 | Konfirmasi: semua foto hanya diunggah dan disimpan di pusat, cabang memakai foto yang sama dari pusat | Ini yang sudah dibangun (hierarki segitiga) | PENTING |
| 14 | Siapa yang boleh menghapus atau mengganti foto di pustaka pusat? | Satu foto dipakai banyak domain, jadi hapus di pusat berarti hilang di semua cabang | PENTING |
| 15 | Logo dan banner khusus tiap cabang juga disimpan di pusat? | Konsisten dengan aset terpusat | BISA MENYUSUL |

### B5. Redaksi dan pengguna

| No | Pertanyaan | Kenapa perlu | Prioritas |
|---|---|---|---|
| 16 | Daftar staf beserta perannya (admin, redaktur, wartawan, iklan) dan domain yang dipegang | Membuat akun di sistem baru; semuanya di satu web app | WAJIB |
| 17 | Setuju login wajib 2FA (kode di HP) untuk admin dan redaktur? | Keamanan akun redaksi | PENTING |
| 18 | "Terpopuler" mau dihitung harian, mingguan, atau sepanjang masa? (Kalau sepanjang masa, yang muncul berita 2019-2020) | Isi beranda | PENTING |
| 19 | Alur e-paper harian: siapa yang mengunggah PDF, dan nama filenya mengikuti aturan apa? | Nama file lama tidak konsisten (contoh: koran 9 Maret 2026 bernama `09042026.pdf`) | BISA MENYUSUL |
| 20 | Kategori kembar (Wisata 26/77, Human Interest 12/80, Ibadah Haji 60/82, Sepak Bola 70/84): digabung atau tetap? Urutan menu kanal mau seperti apa? | Menu rapi tanpa merusak link lama | BISA MENYUSUL |
| 21 | 14 artikel lama tanpa kategori sementara dimasukkan ke "News". Perlu dipindah ke kategori lain? | Koreksi data | BISA MENYUSUL |
| 22 | Kalau vendor tidak bisa memberi folder `wp-content`, apakah sekitar 1.300 artikel lama boleh tanpa foto sampul? | Keputusan bila data tidak tersedia | BISA MENYUSUL |

### B6. Jadwal

| No | Pertanyaan | Kenapa perlu | Prioritas |
|---|---|---|---|
| 23 | Target tanggal pindah, dan masa tenang (tidak ada perubahan besar di redaksi) beberapa hari sebelumnya | Ganti nameserver harus minimal 7 hari sebelum hari pindah | WAJIB |

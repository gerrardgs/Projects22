# Draf Chat WhatsApp ke Vendor Lama (Desember 2026)

Untuk: Mas Victor (vendor lama). Pengirim: Gerrard, Tim IT Lentera.
Dasar teknis setiap poin: [VENDOR-DUMP-AUDIT.md](../VENDOR-DUMP-AUDIT.md) (dump 15 Des 2026 dan uji end-to-end 15 Des 2026).
Format WhatsApp: `*tebal*`. Kirim sebagai empat gelembung terpisah.

Catatan pengirim (tidak ikut dikirim):
- Kirim dari nomor yang sama dengan percakapan sebelumnya. Simpan tangkapan layar setiap balasan sebagai bukti upaya sah (PKS Pasal 5(2)(c)).
- Untuk permintaan formal, pakai [SURAT-PERMINTAAN-DATA-VENDOR.md](SURAT-PERMINTAAN-DATA-VENDOR.md) atas nama Lentera.
- Jangan minta password, access key, atau akses server lewat chat. Kalau vendor menawarkan access key, minta yang read-only, dan hanya bila akun cloud memang milik Lentera.
- Jangan ditanyakan ke vendor, tapi ke internal Lentera: kepemilikan akun AdSense (`pub-7789735954443412` di `ads.txt`), GA4/GTM, Search Console, dan registrar domain.

---

## Gelembung 1: hasil cek file

Selamat siang Mas Victor, saya Gerrard dari Tim IT Lentera.

Terima kasih banyak untuk file *lentera-blog.zip* kemarin, Mas. Sudah kami buka dan kami uji: isinya *jw_blog* 75.715 baris dan *jw_blog_category* 82 baris, semuanya terbaca.

Waktu kami cocokkan dengan website yang sedang live, ada dua hal yang mau saya konfirmasi:

1. Data di file berhenti di *9 Maret 2026* (ID terakhir 230657), sedangkan website sekarang sudah sampai sekitar ID 242.000.
2. Untuk artikel *mulai sekitar April 2025*, ID di file beda dengan ID di website. Contoh: "Sopir Avanza Jadi Tersangka..." di website ID *229000*, di file *229014*. Artikel yang lebih lama cocok semua.

Di header file tertulis MariaDB di localhost (Windows), jadi mungkin ini salinan lokal ya Mas? Karena link artikel lama wajib tetap sama, kami butuh ID yang persis sama dengan server live.

## Gelembung 2: data dan file yang kami mohon

Kalau memungkinkan, mohon bantuannya dikirimkan, Mas:

*Database (dari server produksi, sampai tanggal terbaru)*
1. *jw_blog* dan *jw_blog_category*.
2. Tabel *penulis/user*, cukup ID dan nama (tanpa password dan email), supaya nama penulis artikel lama tetap muncul.
3. Tabel *banner/iklan* beserta tujuan kliknya (link */main/banner_ref/...*), *halaman statis*, dan *reels/video* kalau tabelnya terpisah.
4. Tabel *News Center* dan tabel yang menghubungkan artikel ke portal regional (kolom *blog_shift_id*).
5. Tabel *galeri foto/video artikel*. Sekitar 310 artikel (2024 sampai 2026) memakai kode *[image_1]*, *[video_1]*, dan seterusnya, dan di website tampil foto dari folder *circlegallery*. Data galerinya belum ada di file kemarin.

*File media (struktur folder sama persis)*
6. Folder gambar *cdn.lentera.co*, termasuk *c/newscenter* beserta subfolder *high-res* dan *circlegallery*.
7. Folder */upload/* di server lenteratoday.com (logo, e-paper PDF sekitar 1.570 file, video MP4 sekitar 110 file).
8. Folder *wp-content/uploads* sisa WordPress. Masih ada sekitar 1.300 artikel yang fotonya mengarah ke sana.

Untuk file besar boleh lewat link Google Drive atau sejenisnya. Kalau sempat, sertakan juga *SHA-256* tiap file supaya bisa kami cek utuh.

## Gelembung 3: konfigurasi server dan domain

Ada beberapa konfigurasi yang kami perlukan supaya link lama dan email tidak putus waktu pindah:

1. *Aturan redirect di nginx*: misalnya ke mana */wp-content/uploads/...* dan URL lama WordPress diarahkan, juga */main/banner_ref/* dan */main/change_language/*.
2. *Ekspor semua record DNS* (Huawei Cloud DNS) untuk *lenteratoday.com* dan *lentera.co*, termasuk MX (email) dan TXT verifikasi Google. Akun Huawei Cloud yang memegang DNS dan CDN ini atas nama siapa ya, Mas?
3. Pengaturan *CDN cdn.lentera.co*: aturan cache, dan cara thumbnail atau versi *high-res* dibuat. Info juga Mas, saat kami cek, gambar JPG dari CDN terkirim dengan header *Content-Type: application/xml*.
4. Daftar *file sitemap* yang sekarang aktif. Sejak 15 Des, *sitemap-post-1.xml* menjawab *403* dari luar. Apakah memang sengaja dibatasi? Kalau Googlebot ikut terblokir, indeks Google bisa terganggu.

## Gelembung 4: pertanyaan singkat soal cara kerja sistem

1. Jam di database (*blog_date*, *cdate*) itu *WIB* atau UTC, Mas?
2. *Terpopuler* di website dihitung dari periode berapa lama (harian, mingguan, atau sepanjang masa)? *Headline* dan *Trending* dipilih redaksi atau otomatis?
3. Kolom *blog_featured*, *blog_shortcut*, *blog_calendar_type*, *blog_html_template_id*, dan *bloc_shortcut* fungsinya untuk apa? Kode *[image_N]* dan *[video_N]* di isi artikel diganti sistem dengan apa?
4. Ada proses terjadwal (cron) tidak, Mas? Misalnya terbit terjadwal, upload e-paper harian, atau pembuatan sitemap.
5. Portal regional selain lenteratoday.com ada berapa dan domainnya apa saja? Masing-masing database sendiri atau satu database?
6. Pencarian di website memakai URL apa, Mas? Karena */search?q=* menjawab 404.

Mohon maaf merepotkan lagi, Mas, dan terima kasih banyak atas bantuannya.

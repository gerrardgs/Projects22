// SAMPLE CONTENT ONLY. Every article below is fictional placeholder text for the prototype.
// Category ids and names are the real ones from lenteratoday.com/sitemap.xml (25 Sep 2026);
// tenant hostnames for regional editions are placeholders until Gate 0 fixes the real list.

import { defaultAdSlots } from '../ads';
import type { AdSlots, Author, Category, Role, Tenant } from '../types';

// Gate 0 fixed the count (25 Sep 2026): 1 main domain + 8 regional domains. Hostnames of the
// regional domains are not known yet, so regional-1 ... regional-8 are placeholders.
export const TENANTS: Tenant[] = [
  { id: 1, code: 'today', hostname: 'lenteratoday.com', displayName: 'Lentera Today', tagline: 'Terkini, Berimbang, dan Terpercaya' },
  ...Array.from({ length: 8 }, (_, i): Tenant => ({
    id: i + 2,
    code: `regional-${i + 1}`,
    hostname: `regional-${i + 1}.example`,
    displayName: `Lentera Regional ${i + 1}`,
    tagline: 'Edisi regional (nama domain menunggu data Gate 0)',
  })),
];

export const TENANT_ALIASES: Record<string, number> = { 'www.lenteratoday.com': 1 };

export const CATEGORIES: Category[] = [
  { id: 29, name: 'Headline', slug: 'Headline' },
  { id: 30, name: 'Trending', slug: 'Trending' },
  { id: 9, name: 'Pemerintahan', slug: 'Pemerintahan' },
  { id: 10, name: 'Politik', slug: 'Politik' },
  { id: 14, name: 'Hukum', slug: 'Hukum' },
  { id: 15, name: 'Kriminal', slug: 'Kriminal' },
  { id: 13, name: 'Bisnis', slug: 'Bisnis' },
  { id: 16, name: 'Dunia', slug: 'Dunia' },
  { id: 17, name: 'Olahraga', slug: 'Olahraga' },
  { id: 11, name: 'Pendidikan', slug: 'Pendidikan' },
  { id: 24, name: 'Kesehatan', slug: 'Kesehatan' },
  { id: 27, name: 'Teknologi', slug: 'Teknologi' },
  { id: 28, name: 'Otomotif', slug: 'Otomotif' },
  { id: 23, name: 'Gaya Hidup', slug: 'Gaya-Hidup' },
  { id: 26, name: 'Plesiran', slug: 'Plesiran' },
  { id: 25, name: 'Kecantikan', slug: 'Kecantikan' },
  { id: 85, name: 'Selebritas', slug: 'Selebritas' },
  { id: 12, name: 'Human Interest', slug: 'Human-Interest' },
  { id: 22, name: 'Cerita Kota', slug: 'Cerita-Kota' },
  { id: 19, name: 'Opini', slug: 'Opini' },
  { id: 21, name: 'Kolom', slug: 'Kolom' },
  { id: 20, name: 'Tajuk', slug: 'Tajuk' },
  { id: 37, name: 'E-Paper', slug: 'EPaper' },
];

// Development accounts. Passwords come from SEED_PASSWORD (see .env.example); 2FA is enrolled on
// first login for admin and redaktur.
export const SEED_USERS: Array<{ id: number; email: string; displayName: string; role: Role; tenantId?: number }> = [
  { id: 1, email: 'redaksi@contoh.invalid', displayName: 'Redaksi Lentera', role: 'redaktur' },
  { id: 2, email: 'kota@contoh.invalid', displayName: 'Tim Liputan Kota', role: 'wartawan' },
  { id: 3, email: 'ekonomi@contoh.invalid', displayName: 'Tim Liputan Ekonomi', role: 'wartawan' },
  { id: 4, email: 'olahraga@contoh.invalid', displayName: 'Tim Liputan Olahraga', role: 'wartawan' },
  { id: 5, email: 'internasional@contoh.invalid', displayName: 'Tim Liputan Internasional', role: 'wartawan' },
  { id: 6, email: 'gayahidup@contoh.invalid', displayName: 'Tim Gaya Hidup', role: 'wartawan' },
  { id: 7, email: 'admin@contoh.invalid', displayName: 'Admin Sistem', role: 'admin' },
  { id: 8, email: 'iklan@contoh.invalid', displayName: 'Admin Iklan', role: 'iklan' },
  // Ad staff of one branch: can manage ads of regional-1 only (users.tenant_id).
  { id: 9, email: 'iklan.regional1@contoh.invalid', displayName: 'Iklan Regional 1', role: 'iklan', tenantId: 2 },
];

// Default tags by category (indexes into TAGS) when a row does not specify its own.
export const TAGS_BY_CATEGORY: Record<number, number[]> = {
  29: [0], 9: [1, 7], 10: [7], 13: [2], 27: [2], 28: [0], 11: [3], 24: [4], 17: [5], 26: [6], 20: [7], 19: [7],
};

export const TAGS = ['Lalu Lintas', 'Banjir', 'UMKM', 'Pendidikan', 'Kesehatan', 'Sepak Bola', 'Wisata', 'Transparansi'];

// Every domain starts with all placements at standard IAB sizes (apps/web/src/lib/ads.ts); each domain then
// keeps its own set, sizes, banners and ads.txt.
export const DEFAULT_AD_SLOTS: AdSlots = defaultAdSlots();

// Legacy banner ids observed in /main/banner_ref/{id} links (25 Sep 2026); targets are placeholders.
export const SEED_BANNERS = [
  { id: 76, tenantId: 1, slotCode: 'home-top', title: 'Contoh banner mitra A', targetUrl: 'https://contoh.invalid/mitra-a' },
  { id: 82, tenantId: 1, slotCode: 'article-inline', title: 'Contoh banner mitra B', targetUrl: 'https://contoh.invalid/mitra-b' },
  { id: 83, tenantId: 1, slotCode: 'article-sidebar', title: 'Contoh banner mitra C', targetUrl: null },
  // A branch sells its own spaces: same placement, different advertiser (no ad is shared with the centre).
  { id: 87, tenantId: 2, slotCode: 'home-top', title: 'Contoh banner mitra cabang Regional 1', targetUrl: 'https://contoh.invalid/mitra-cabang-1' },
];

export const AUTHORS: Author[] = [
  { id: 1, displayName: 'Redaksi Lentera', role: 'redaktur' },
  { id: 2, displayName: 'Tim Liputan Kota', role: 'wartawan' },
  { id: 3, displayName: 'Tim Liputan Ekonomi', role: 'wartawan' },
  { id: 4, displayName: 'Tim Liputan Olahraga', role: 'wartawan' },
  { id: 5, displayName: 'Tim Liputan Internasional', role: 'wartawan' },
  { id: 6, displayName: 'Tim Gaya Hidup', role: 'wartawan' },
];

// [categoryId, authorId, title, excerpt, tenants (first = primary), aiAssisted]
export type SeedRow = [number, number, string, string, number[], boolean?, ('reel' | 'draft')?, number[]?];
// [.., aiAssisted, 'reel' | 'draft', tag indexes into TAGS]

export const ARTICLE_ROWS: SeedRow[] = [
  [29, 2, 'Pemkot Uji Coba Rekayasa Lalu Lintas Satu Arah di Koridor Pusat Kota', 'Uji coba berlangsung dua pekan. Dinas Perhubungan memantau antrean di enam simpang sebelum memutuskan penerapan permanen.', [1, 2]],
  [9, 2, 'Anggaran Perbaikan Drainase Naik, Target 40 Titik Genangan Tuntas Tahun Depan', 'Pemerintah daerah memprioritaskan kawasan padat penduduk yang tergenang setiap musim hujan.', [1]],
  [30, 6, 'Kafe Buku Bermunculan, Anak Muda Kembali Membaca di Ruang Publik', 'Pengelola mencatat kunjungan meningkat saat akhir pekan, sebagian besar pelajar dan mahasiswa.', [1, 3]],
  [17, 4, 'Klub Lokal Amankan Tiga Poin Lewat Gol di Menit Akhir', 'Pelatih menilai perubahan formasi di babak kedua menjadi pembeda dalam laga yang ketat.', [1, 2, 3]],
  [16, 5, 'Negara-Negara Asia Tenggara Bahas Kerja Sama Pangan di Tengah Cuaca Ekstrem', 'Pertemuan tingkat menteri menyoroti cadangan beras regional dan sistem peringatan dini.', [1]],
  [13, 3, 'Harga Cabai di Pasar Tradisional Turun Tipis Menjelang Akhir Bulan', 'Pedagang menyebut pasokan dari sentra produksi mulai normal setelah panen raya.', [1, 2]],
  [15, 2, 'Polisi Ungkap Jaringan Pencurian Kendaraan Lintas Kota', 'Barang bukti berupa belasan sepeda motor diamankan dari sebuah gudang di pinggiran kota.', [1]],
  [14, 2, 'Sidang Gugatan Warga Soal Izin Bangunan Memasuki Tahap Pembuktian', 'Majelis hakim meminta kedua pihak menghadirkan saksi ahli tata ruang pada sidang berikutnya.', [1]],
  [10, 1, 'DPRD Gelar Rapat Dengar Pendapat Soal Tarif Air Bersih', 'Sejumlah fraksi meminta kenaikan tarif ditunda sampai kualitas layanan membaik.', [1, 3]],
  [11, 2, 'Sekolah Terapkan Kelas Literasi Digital untuk Siswa Kelas Tujuh', 'Materi mencakup cara memeriksa kebenaran informasi dan menjaga data pribadi di internet.', [1, 2]],
  [24, 6, 'Dinas Kesehatan Imbau Warga Waspadai Demam Berdarah Saat Pancaroba', 'Gerakan menguras, menutup, dan mendaur ulang kembali digencarkan di tingkat RT.', [1, 2, 3]],
  [27, 3, 'UMKM Mulai Beralih ke Pembayaran Digital, Transaksi Tunai Menyusut', 'Pelaku usaha menilai pencatatan keuangan menjadi lebih rapi sejak memakai kode QR.', [1]],
  [28, 3, 'Minat Kendaraan Listrik Roda Dua Naik, Bengkel Konversi Kebanjiran Pesanan', 'Biaya operasional harian yang lebih rendah menjadi alasan utama konsumen beralih.', [1]],
  [23, 6, 'Tren Bersepeda ke Kantor Kembali Ramai di Kawasan Perkantoran', 'Komunitas pesepeda mendorong penambahan jalur khusus yang terlindung dari kendaraan bermotor.', [1, 2]],
  [26, 6, 'Menyusuri Kampung Wisata di Lereng Gunung, Kopi dan Kabut Pagi', 'Warga mengelola homestay secara bergilir sehingga pendapatan terbagi merata.', [1, 3]],
  [85, 6, 'Musisi Lokal Rilis Album Bertema Kota Kelahiran', 'Sepuluh lagu dalam album ini direkam di studio rumahan selama dua tahun.', [1]],
  [12, 2, 'Penjahit di Gang Sempit Ini Sudah Empat Dekade Melayani Pelanggan yang Sama', 'Mesin jahit tua peninggalan ayahnya masih dipakai setiap hari.', [1, 2]],
  [22, 2, 'Pasar Malam Kembali Hidup, Pedagang Kecil Menyambut Ramai Pengunjung', 'Pengelola menata ulang lapak agar jalur pejalan kaki tetap lega.', [1, 2]],
  [19, 1, 'Menjaga Tautan Lama: Arsip Berita adalah Ingatan Publik', 'Setiap berita yang pernah terbit adalah rujukan. Memutus tautannya berarti menghapus jejak.', [1]],
  [21, 1, 'Kota yang Ramah Pejalan Kaki Dimulai dari Trotoar yang Tidak Terputus', 'Kebijakan transportasi sering melompat ke proyek besar dan melupakan hal paling dasar.', [1]],
  [20, 1, 'Tajuk: Transparansi Anggaran Bukan Pilihan, Melainkan Kewajiban', 'Warga berhak mengetahui ke mana setiap rupiah pajak dibelanjakan.', [1]],
  [29, 3, 'Inflasi Daerah Terkendali, Pemda Perluas Operasi Pasar ke Kecamatan', 'Operasi pasar kini digelar bergiliran di sebelas kecamatan dengan jadwal yang diumumkan sepekan sebelumnya.', [1, 3]],
  [9, 2, 'Layanan Administrasi Kependudukan Kini Buka hingga Malam di Mal Pelayanan Publik', 'Perpanjangan jam layanan menyasar pekerja yang sulit datang pada jam kantor.', [1, 2]],
  [17, 4, 'Atlet Pelajar Raih Tiga Medali Emas di Kejuaraan Renang Tingkat Provinsi', 'Pelatih menyebut latihan pagi rutin selama delapan bulan membuahkan hasil.', [2, 1]],
  [17, 4, 'Turnamen Futsal Antarkampung Diikuti 64 Tim, Final Digelar di Alun-Alun', 'Panitia menyiapkan layar lebar agar warga bisa menonton bersama.', [1, 3]],
  [16, 5, 'Harga Minyak Dunia Bergerak Fluktuatif, Pasar Menunggu Data Cadangan', 'Analis menilai pergerakan jangka pendek masih dipengaruhi sentimen pasokan.', [1]],
  [16, 5, 'Festival Film Internasional Tampilkan Karya Sutradara Muda Asia', 'Tiga film pendek asal Indonesia masuk dalam program kompetisi.', [1]],
  [13, 3, 'Ekspor Kerajinan Rotan Tumbuh, Perajin Kewalahan Penuhi Pesanan', 'Pembeli dari luar negeri meminta sertifikasi bahan baku berkelanjutan.', [1, 2]],
  [13, 3, 'Suku Bunga Kredit Usaha Rakyat Tetap, Penyaluran Dipercepat', 'Bank penyalur diminta menyederhanakan dokumen bagi pemohon usaha mikro.', [1]],
  [15, 2, 'Warga Diminta Waspadai Modus Penipuan Lewat Pesan Undangan Digital', 'Berkas yang dikirim berisi aplikasi yang dapat membaca pesan singkat di ponsel korban.', [1, 2, 3], true],
  [14, 2, 'Pengadilan Putuskan Sengketa Lahan Parkir, Pemkot Diminta Kembalikan Hak Warga', 'Putusan dapat diajukan banding dalam waktu empat belas hari.', [1]],
  [10, 1, 'Partisipasi Pemilih Muda Jadi Sorotan dalam Diskusi Publik Kampus', 'Mahasiswa meminta materi pendidikan pemilih disampaikan dengan bahasa yang lebih dekat.', [1, 2]],
  [11, 2, 'Beasiswa Daerah Dibuka, Kuota Tahun Ini Bertambah 200 Penerima', 'Pendaftaran dilakukan daring dengan verifikasi dokumen di kecamatan.', [3, 1]],
  [24, 6, 'Puskesmas Keliling Jangkau Desa Terpencil, Pemeriksaan Gratis Sepekan', 'Layanan meliputi cek tekanan darah, gula darah, dan konsultasi gizi balita.', [1, 3]],
  [27, 3, 'Sekolah Pemrograman Gratis untuk Remaja Digelar di Perpustakaan Kota', 'Peserta belajar membuat situs sederhana dalam delapan pertemuan.', [1, 2]],
  [28, 3, 'Uji Emisi Gratis Digelar, Separuh Kendaraan Tua Tidak Lolos', 'Petugas memberi saran perawatan bagi pemilik kendaraan yang gagal uji.', [1]],
  [23, 6, 'Kebun Atap di Rumah Susun Jadi Sumber Sayur Harian Penghuni', 'Hasil panen dibagi bergilir dan sebagian dijual untuk kas warga.', [1, 2]],
  [26, 6, 'Jalur Pendakian Dibuka Kembali dengan Kuota Harian Terbatas', 'Pendaki wajib membawa turun kembali seluruh sampah yang dibawa naik.', [1]],
  [25, 6, 'Perawatan Kulit Sederhana untuk Cuaca Panas dan Lembap', 'Dermatolog menyarankan tabir surya dan pelembap ringan sebagai langkah dasar.', [1], true],
  [12, 2, 'Relawan Perpustakaan Keliling Antar Buku ke Kampung Nelayan', 'Setiap Sabtu, perahu kecil berisi ratusan buku bersandar di dermaga.', [1, 3]],
  [22, 2, 'Kisah Stasiun Tua yang Kini Jadi Ruang Pameran Seni', 'Bangunan cagar budaya itu direstorasi tanpa mengubah struktur aslinya.', [1, 2]],
  [30, 4, 'Video Pemain Cilik Menggiring Bola Melewati Lima Lawan Ramai Dibagikan', 'Sekolah sepak bola tempatnya berlatih kebanjiran pendaftar baru.', [1, 2, 3]],
  [19, 1, 'Opini: Data Terbuka Membuat Kebijakan Lebih Mudah Diuji', 'Ketika data dibuka, warga dapat ikut memeriksa, bukan sekadar menerima.', [1]],
  [21, 1, 'Kolom: Belajar dari Pasar Tradisional yang Bertahan Puluhan Tahun', 'Kepercayaan antara pedagang dan pembeli adalah modal yang tidak tercatat di neraca.', [1]],
  [37, 1, 'E-Paper Edisi Kamis: Rekayasa Lalu Lintas dan Wajah Baru Pasar Malam', 'Baca edisi cetak digital lengkap dengan rubrik kota, ekonomi, dan olahraga.', [1]],
  // Reels share the article id space and are also served at /reels/{id}/{slug} (observed 25 Sep 2026).
  [22, 2, 'Video: Suasana Pagi di Pasar Induk Sebelum Subuh', 'Rekaman singkat aktivitas bongkar muat sayur sejak pukul tiga pagi.', [1, 4, 5], false, 'reel', [2]],
  [17, 4, 'Video: Latihan Akademi Sepak Bola Usia Dini di Lapangan Kampung', 'Pelatih memperkenalkan permainan umpan pendek kepada anak usia sembilan tahun.', [1, 6], false, 'reel', [5]],
  [26, 6, 'Video: Kabut Tipis Menyelimuti Jalur Pendakian Pagi Ini', 'Pendaki diminta memperhatikan jarak pandang dan membawa penerangan.', [7, 1], false, 'reel', [6]],
  // Regional-first stories so every regional edition has its own lead.
  [9, 2, 'Pemkab Buka Posko Pengaduan Jalan Rusak di Setiap Kecamatan', 'Laporan warga ditindaklanjuti dengan survei lapangan paling lambat tujuh hari.', [4, 1]],
  [11, 2, 'Sekolah Dasar di Pinggiran Kota Terima Bantuan Perpustakaan Digital', 'Perangkat baca dipinjamkan bergilir kepada siswa kelas empat sampai enam.', [5]],
  [13, 3, 'Sentra Batik Rumahan Kebanjiran Pesanan Seragam Sekolah', 'Perajin menambah tenaga lepas dari warga sekitar untuk mengejar tenggat.', [6, 1]],
  [24, 6, 'Posyandu Remaja Mulai Rutin Digelar Setiap Bulan', 'Kegiatan meliputi cek hemoglobin, konsultasi gizi, dan kesehatan mental.', [7]],
  [17, 4, 'Turnamen Voli Antardesa Masuki Babak Delapan Besar', 'Pertandingan digelar sore hari untuk menghindari cuaca terik.', [8, 1]],
  [22, 2, 'Jembatan Gantung Baru Pangkas Waktu Tempuh Siswa ke Sekolah', 'Sebelumnya siswa harus memutar sejauh empat kilometer.', [9, 1]],
  // Draft: never visible publicly, used by admin tests.
  [29, 2, 'Draf: Rencana Penataan Pedagang Kaki Lima di Alun-Alun', 'Draf liputan, belum diverifikasi redaktur.', [1], false, 'draft'],
];

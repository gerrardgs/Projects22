# Prinsip Desain Produk

Dokumen ini mengatur keputusan UX. Nilai visual konkret (warna, tipografi, ukuran) ada di
[DESIGN_SYSTEM.md](DESIGN_SYSTEM.md).

## 1. Portal publik

1. **Kontinuitas lebih penting dari pembaruan visual.** Pembaca datang dari tautan lama dan Google.
   Struktur navigasi kategori yang ada (23 kategori di sitemap, mis. Headline, Trending, Pemerintahan)
   dipertahankan di rilis pertama. Redesain besar dilakukan setelah Gate 5.
2. **Konten tidak boleh bergeser.** Slot iklan memesan ruang sejak awal (anti-CLS); gambar punya
   `width`/`height` eksplisit.
3. **Kecepatan pada perangkat menengah.** Sebagian besar pembaca berita regional diasumsikan
   mengakses lewat ponsel; asumsi ini diverifikasi dari data GA4 di Gate 1 sebelum dijadikan dasar
   keputusan. Target Core Web Vitals ada di [PRD.md](PRD.md).
4. **Keterbacaan artikel.** Lebar baris 60-75 karakter, ukuran teks dasar minimal 16 px, kontras
   teks memenuhi WCAG 2.1 AA (4,5:1).

## 2. Admin dan News Center

1. **Satu dashboard untuk semua domain.** Pemilih domain di header menggantikan 8 login terpisah.
2. **Publikasi multi-domain dalam satu layar.** Daftar centang domain tujuan di form artikel;
   domain primer ditandai dan menentukan canonical.
3. **Slug beku terlihat jelas.** Setelah terbit, slug ditampilkan terkunci dengan penjelasan
   singkat (URL sudah terindeks). Mengubah judul tidak mengubah URL.
4. **Status jujur.** Kegagalan unggah atau simpan ditampilkan eksplisit, tidak disembunyikan.

## 2a. News Center (terimplementasi)

Sidebar gelap dengan menu sesuai peran, kartu ringkasan status, tabel artikel dengan filter, editor
dua kolom (isi dan pengaturan) dengan pratinjau langsung di iframe tersandbox, panel publikasi berisi
daftar centang 9 domain dan pilihan domain primer, halaman iklan per domain. Tampilan diperiksa
dengan screenshot pada 25 Sep 2026.

## 3. Aksesibilitas

Sudah: label pada setiap input admin, fokus terlihat, tautan "Langsung ke konten", `alt` gambar sampul
memakai judul artikel. Belum: kolom alt khusus per foto untuk wartawan, dan uji navigasi keyboard
menyeluruh di admin (belum dilakukan secara manual). Lighthouse 25 Sep 2026: skor aksesibilitas 100
di beranda, artikel, dan kanal setelah dua perbaikan: warna tombol bagikan dinaikkan kontrasnya
(WhatsApp `#0E7A4D` 5,37:1, Facebook `#1463C9` 5,74:1 terhadap teks putih) dan nama aksesibel logo
serta banner dibuat memuat teks yang terlihat.

## 4. Yang belum bisa diputuskan

Identitas visual final (logo, palet resmi) belum tersedia di repo. Nilai di DESIGN_SYSTEM.md
adalah placeholder netral yang harus diganti dengan aset resmi Lentera.

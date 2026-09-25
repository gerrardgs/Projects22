# Risiko Legal dan Celah pada Draf Kontrak

Draf Perjanjian Kerja Sama (PKS) yang sudah ada cukup lengkap dan sudah benar di sebagian besar
poin (kepemilikan data Pasal 12, hak cipta pesanan Pasal 11, pelindungan data pribadi Pasal 14
merujuk UU 27/2022 dengan benar). Dokumen ini hanya menyoroti celah dan hal yang butuh keputusan
eksplisit sebelum tanda tangan, bukan menulis ulang draf yang sudah ada.

## 1. Hak cipta kode: konfirmasi status hukum saat ini

Catatan pengembang di sumber sendiri sudah tepat: berdasarkan **Pasal 36 UU No. 28 Tahun 2014
tentang Hak Cipta**, pencipta ciptaan pesanan adalah pihak yang membuatnya (vendor lama),
**kecuali diperjanjikan lain secara tertulis**. Ini berarti, sampai terbukti ada klausul tertulis
sebaliknya di kontrak lama Lentera dengan vendor, **kode sumber sistem lama kemungkinan besar
secara hukum adalah milik vendor**, bukan Lentera, walaupun Lentera yang membayar pengembangannya.

Implikasi praktis: ini memperkuat alasan mengapa pendekatan proyek ini **harus** "bangun ulang dari
nol" (sudah jadi keputusan di BP-LNT-001), bukan "minta salinan source code lalu modifikasi", opsi
kedua itu kemungkinan besar tidak punya dasar hukum tanpa klausul tertulis eksplisit. Tindakan
konkret: minta salinan kontrak lama dengan vendor untuk memastikan poin ini sebelum menganggapnya
selesai, ini masuk Gate 0 di dokumen 02.

## 2. Draf PKS baru: celah yang perlu diisi, bukan sekadar bracket kosong

Selain isian `[...]` yang memang wajib diisi PARA PIHAK, ada beberapa poin substansi yang layak
diperhatikan saat negosiasi, bukan sekadar formalitas:

- **Pasal 18(3), batas tanggung jawab ganti rugi "paling tinggi sebesar nilai pembayaran yang telah
  diterima".** Ini klausul standar dan wajar untuk melindungi Pihak Kedua, tapi pastikan pengecualian
  di ayat yang sama (pelanggaran kerahasiaan, pelindungan data pribadi, kesengajaan) tidak diam-diam
  mencakup "kegagalan menjaga URL tetap hidup", kegagalan preservasi URL akibat kelalaian teknis
  biasa (bukan kesengajaan) harus tetap masuk kategori dibatasi ganti ruginya, bukan tak terbatas.
  Ini poin negosiasi penting bagi Pihak Kedua karena risiko SEO adalah risiko yang secara eksplisit
  paling ditekankan sepanjang proyek ini.
- **Pasal 10(4), "PIHAK KEDUA tidak menjamin kelengkapan data yang tidak pernah diserahkan".**
  Klausul ini benar dan penting, tapi perlu dipasangkan dengan kewajiban Pihak Kedua mendokumentasikan
  secara tertulis *apa saja* yang diminta ke vendor dan kapan, supaya ada jejak bila nanti terjadi
  perselisihan soal "apakah sudah cukup berusaha meminta data secara sah" (relevan dengan Jalur A/B/C
  di dokumen 02).
- **Lampiran D (Daftar Aset Digital)** saat ini berstatus `[diisi]` untuk hampir semua baris,
  termasuk siapa pemegang akun GTM/GA4/GSC. Dokumen ini **tidak boleh disepakati kosong**; isian
  Lampiran D pada dasarnya *adalah* output dari Gate 0 di dokumen 02. Urutan yang benar: selesaikan
  Gate 0 dulu, baru Lampiran D diisi dan PKS ditandatangani, bukan sebaliknya.

## 3. Risiko yang sudah diidentifikasi dengan benar di sumber, saya konfirmasi ulang sebagai prioritas

- **Vendor tidak kooperatif / domain atas nama vendor bukan Lentera.** Ini risiko tertinggi karena
  menentukan apakah Gate 0 dan Gate 2 bisa lulus sama sekali. Bila domain ternyata terdaftar atas
  nama vendor (bukan Lentera), ini bukan lagi murni masalah teknis, perlu penanganan hukum terpisah
  (sengketa domain), yang secara eksplisit sudah dikeluarkan dari ruang lingkup PKS (poin 5,
  "PENTING BACA SEBELUM DIGUNAKAN") dan diserahkan ke kuasa hukum Lentera. Jangan mulai kerja teknis
  sebelum status kepemilikan domain ini jelas, ini blocker mutlak, bukan risiko yang bisa dimitigasi
  sambil jalan.
- **Verifikasi GSC hilang saat pindah nameserver** (sudah dicatat developer). Mitigasi konkretnya
  sudah masuk Gate 0 poin 2 di dokumen 02 (dikoreksi): salin record TXT verifikasi ke zona baru
  *sebelum* nameserver diganti, dan tambahkan URL-prefix property dengan meta tag sebagai cadangan.
  Domain property GSC tidak bisa diverifikasi dengan HTML file/meta tag.
- **Bucket media terbuka publik** (M-06 di BP-LNT-001) adalah kerentanan keamanan aktif di sistem
  *lama*, bukan sesuatu yang jadi tanggung jawab Pihak Kedua untuk memperbaiki di sistem lama
  (itu masih dikuasai vendor), tapi wajib **tidak diwariskan** ke sistem baru (BR-11 di BP-LNT-001
  sudah benar mengunci ini sebagai aturan bisnis wajib). Konfirmasi eksplisit: jangan gunakan
  bucket lama yang terbuka itu sebagai sumber ekstraksi data massal (lihat dokumen 02 Gate 2);
  selain alasan hukum, itu juga sinyal ke vendor bahwa ada aktivitas tidak biasa sebelum Lentera
  siap cutover.

## 4. Checklist sebelum tanda tangan PKS (ringkas)

- [ ] Gate 0 lulus penuh (dokumen 02), domain, akses analitik, isi kontrak vendor lama sudah jelas
- [ ] Lampiran D terisi penuh, bukan `[diisi]`
- [ ] Pasal 18(3) sudah dinegosiasikan eksplisit soal cakupan pengecualian batas tanggung jawab
- [ ] Sumber invoice vendor 6 bulan terakhir + nilai kontrak tahunan pemda sudah di tangan (untuk
      dasar harga di dokumen 03, dan untuk N1/N2 bila memakai argumen value-based pricing ke klien)
- [ ] Ditinjau ahli hukum (ini sudah jadi peringatan eksplisit di halaman 1 draf PKS, jangan
      dilewati hanya karena draf terlihat sudah lengkap)

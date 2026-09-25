# Arsitektur Rekomendasi: Sistem Lentera Baru

## 1. Prinsip dasar yang tidak bisa ditawar

Ini berasal langsung dari transkrip rapat ("PR-nya adalah ketika berita itu diklik dicari berita itu
harus ada", "link ini tidak boleh berubah") dan dikonfirmasi BP-LNT-001 (BR-01 s.d. BR-04). Semua
keputusan stack di bawah tunduk pada tiga aturan ini:

- **BR-01**: setiap URL berita/kategori/reels/halaman yang aktif di sistem lama wajib tetap
  merespons 200, atau 301 satu langkah ke URL kanonik. Tidak ada redirect chain, tidak ada 307/500.
- **BR-02**: ID artikel lama dipertahankan sebagai kunci; URL kanonik tidak berubah setelah terbit.
- **BR-04**: satu artikel disimpan satu kali, tampil di banyak domain, **tidak ada lagi penyalinan
  data antar-8-database** (ini menghapus akar masalah M-03 di BP-LNT-001: sinkronisasi rapuh).

## 2. Kenapa saya menolak sebagian "Master Blueprint" (dokumen audit)

Dokumen audit merekomendasikan PostgreSQL/TiDB, penyimpanan S3-compatible, Next.js SSR/ISR, dan
message broker Redis+BullMQ dalam arsitektur "Decoupled Multi-Tenant Headless Platform". Secara
teknis semua benar dan modern, tapi tiga hal ini tidak proporsional untuk proyek ini:

1. **Ganti database engine (MySQL → PostgreSQL/TiDB) tidak memberi manfaat sepadan risikonya.**
   Sumber data adalah MySQL. Memindahkan skema relasional dari MySQL ke Postgres/TiDB menambah satu
   lapisan penerjemahan tipe data dan perilaku query yang murni menambah risiko migrasi tanpa
   menyelesaikan masalah apa pun yang disebutkan di transkrip. TiDB secara khusus dirancang untuk
   skala data terdistribusi jauh di atas "puluhan ribu artikel" yang disebut di transkrip dan audit
   sendiri (~83 ribu URL; observasi sitemap publik 25 Sep 2026 menghasilkan estimasi ~84,8 ribu
   entri `/post/item/`, konsisten dengan angka itu). Ini over-engineering yang murni menambah
   permukaan kegagalan.
2. **Message broker (Redis + BullMQ) adalah solusi untuk masalah yang belum ada.** Kebutuhan
   sebenarnya (BP-LNT-001 TB-02) adalah: redaktur memilih domain tujuan, sistem menandai artikel
   tampil di domain itu, sebuah operasi tulis baris di tabel pivot `article_tenants`, bukan
   pekerjaan async yang butuh antrean. Antrean baru masuk akal kalau nanti volume publish serentak
   sangat tinggi; itu bukan kondisi Lentera saat ini (jaringan berita regional, bukan portal besar).
3. **Kompleksitas ini berbanding lurus dengan ukuran tim yang dibutuhkan**, dan diskusi harga di
   sumber lain sudah menetapkan realitasnya: proyek ini kemungkinan dikerjakan solo atau tim 2 orang
   dengan bantuan AI, bukan tim 4-5 orang khusus DevOps. Stack yang butuh mengelola cluster
   PostgreSQL/TiDB + message broker + edge worker custom akan menghabiskan waktu tim kecil untuk
   *mengoperasikan infrastruktur*, bukan menyelesaikan PR utama (preservasi URL & migrasi data).

## 3. Yang saya pertahankan dari kedua proposal

Bagian-bagian ini benar secara teknis di kedua sumber dan saya konfirmasi sebagai keputusan final:

- **Routing berbasis ID, bukan slug** (prinsip dari respons "Prinsip 1"). Rute
  `/post/item/{id}/{apa-pun-slug-nya}` diresolve berdasarkan `legacy_id`. Jika slug tidak cocok
  dengan slug kanonik tersimpan, kirim 301 ke URL kanonik. Ini sekaligus membereskan masalah M-07
  (duplikasi URL akibat slug salah) di BP-LNT-001 tanpa kerja tambahan. Observasi 25 Sep 2026:
  sistem lama menjawab `200` untuk slug apa pun (termasuk tanpa slug) dengan `<link rel="canonical">`
  ke URL benar. Artinya duplikasi saat ini dimitigasi oleh tag canonical, bukan oleh redirect.
  Sistem baru mengganti mekanisme itu dengan 301, perilaku yang lebih tegas bagi crawler.
- **Hostname media tetap `cdn.lentera.co`.** Seluruh objek bucket disalin ke object storage baru
  (Cloudflare R2, bukan alasan performa semata, tapi karena R2 tanpa biaya egress, penting untuk
  situs berita bertrafik tinggi) dengan path identik (pola terobservasi: `/c/newscenter/news/{yymm}/...`),
  lalu `cdn.lentera.co` dipasang sebagai custom domain bucket R2. HTML artikel lama yang berisi
  ribuan tautan gambar absolut tidak perlu disentuh sama sekali. **Prasyarat teknis yang sebelumnya
  tidak disebut**: custom domain R2 mensyaratkan zona `lentera.co` aktif di akun Cloudflare yang
  sama dengan bucket. Saat ini `cdn.lentera.co` adalah CNAME ke CDN Huawei dan zona `lentera.co`
  berada di Huawei Cloud DNS. Jadi nameserver `lentera.co` wajib dipindah ke Cloudflare lebih dulu
  (lihat dokumen 02 Gate 4).
- **Satu codebase, satu database, multi-tenant**, bukan 8 salinan. Skema `tenants`,
  `articles`, `article_tenants` (pivot), `tenant_configs`, `media_assets` dari dokumen audit
  sudah tepat secara desain relasional; saya pertahankan skema itu **tapi dijalankan di atas MySQL
  8.4 LTS**, bukan PostgreSQL. MySQL mendukung kolom `JSON` (dipakai untuk `ad_slots_config`), jadi
  tidak ada fitur yang hilang dengan tetap di MySQL, hanya menghindari risiko migrasi engine yang
  percuma. **Koreksi versi**: MySQL 8.0 sudah berakhir dukungan (EOL) pada April 2026, sehingga
  target yang benar adalah seri 8.4 LTS (dukungan diperkirakan sampai sekitar 2032). Dump dari
  vendor yang kemungkinan berasal dari 8.0 atau 5.7 diimpor ke 8.4; perbedaan perilaku dicatat di
  [DATABASE.md](DATABASE.md).
- **Redirect table untuk pola URL tak beraturan** (`legacy_url_lookup` → 301), dan **zero-downtime
  cutover** (pindah nameserver lebih dulu dengan record identik, TTL rendah, sertifikat SSL
  disiapkan di muka, dual-run saat eksekusi), keduanya prosedur standar yang benar dan tidak
  berubah oleh pilihan stack. Detail koreksi urutan DNS ada di dokumen 02 Gate 4.

## 4. Stack final yang direkomendasikan

| Layer | Pilihan | Alasan |
|---|---|---|
| Aplikasi web (portal + admin + News Center) | **Next.js 16 (App Router) + TypeScript**, final 25 Sep 2026 | Lihat keputusan di bawah (bagian 4.1). |
| Database | **MySQL 8.4 LTS** (keluarga engine sama dengan sumber data asli; 8.0 sudah EOL April 2026) | Nol risiko migrasi engine; skema multi-tenant tetap bisa diterapkan penuh. |
| ORM/migrasi | Prisma 7 (bila Next.js; wajib driver adapter `@prisma/adapter-mariadb` untuk MySQL) atau Eloquent (bila Laravel) | Standar, mengurangi bug query manual saat membangun ulang skema. |
| Media & CDN | Cloudflare R2 (S3-compatible), hostname `cdn.lentera.co` dipertahankan sebagai R2 custom domain (zona harus di Cloudflare) | Tanpa biaya egress, menghapus SPOF penyimpanan foto tunggal yang disebut di transkrip. |
| Cache | Redis (cache halaman/query saja, **bukan** message broker) + cache edge Cloudflare | Menjawab keluhan "loading lambat" (M-04) tanpa kompleksitas antrean. |
| DNS & edge | Cloudflare (DNS, SSL, 301 rules, WAF dasar) | Satu tempat kontrol TTL dan redirect saat cutover; gratis di tier awal. |
| Observability | Uptime monitor (mis. UptimeRobot/Better Uptime) + log error bawaan hosting | Cukup untuk skala tim kecil; tidak perlu stack observability enterprise di fase awal. |

### 4.1 Keputusan framework: Next.js (final, 25 Sep 2026)

Sebelumnya keputusan ini kondisional. Pemilik proyek meminta keputusan final, dan pilihannya
**Next.js 16 + TypeScript**. Dasarnya ada empat, diurutkan dari yang paling berbobot:

| Kriteria | Next.js | Laravel | Bobot |
|---|---|---|---|
| Penguasaan eksekutor | Kandidat di transkrip sudah membangun dengan Next.js, App Router, TypeScript, Tailwind | Tidak disebut di sumber | Tertinggi: migrasi 83 ribu URL bukan tempat belajar framework baru |
| Aset yang sudah terbukti | Portal, News Center, API, dan alat migrasi sudah berjalan dan lulus 66 tes unit, 19 cek e2e admin, 134 cek paritas URL, di memory dan di MySQL 8.4 + Redis | Harus ditulis ulang dan diverifikasi ulang dari nol | Tinggi |
| Satu bahasa untuk aplikasi, alat migrasi, dan tes | Ya (TypeScript/Node). URL contract diuji identik di dua implementasi | Tidak: alat migrasi Node, aplikasi PHP | Sedang |
| Kontrol status redirect (BR-01) | Helper bawaan hanya 307/308; **dimitigasi** dengan `proxy.ts` yang menjawab 301, terbukti oleh tes | `redirect()->permanent()` langsung 301 | Sedang (sudah teratasi) |

Kelebihan Laravel yang diakui dan tidak diabaikan: panel admin cepat (Filament), hosting PHP murah
dan banyak tersedia di Indonesia, pasar tenaga PHP besar, autentikasi dan 2FA siap pakai (Fortify),
antrean bawaan. Kekurangan Next.js yang diterima: butuh hosting Node (VPS, container, atau platform),
rilis mayor dan rilis keamanan yang sering (misalnya rilis keamanan terjadwal 30 Sep 2026), serta
model cache App Router yang lebih kompleks.

**Syarat meninjau ulang**: bila tim pelaksana yang direkrut hanya menguasai PHP. Keputusan ini
mengikat dari sisi eksekusi, bukan dari sisi preferensi teknologi.

## 5. Yang sengaja tidak dibangun di versi awal (opsional, ditunda)

Sesuai BP-LNT-001 TB-07 dan Peraturan Dewan Pers 1/PERATURAN-DP/I/2025 yang sudah dirujuk situs
Lentera: **modul AI redaksi (M10) ditunda sampai sistem inti stabil**. Ini juga selaras dengan
rekomendasi "Paket C" di draf PKS. Jangan mulai fitur AI redaksi sebelum Milestone stabilisasi lulus
,  ini bukan soal teknis, tapi soal fokus tim kecil pada risiko terbesar (SEO/migrasi) dulu.

Rekayasa Anti-CLS untuk slot iklan (aspect-ratio statis pada container banner) dari dokumen audit
tetap saya pertahankan sebagai perbaikan kecil murah, ini langsung menjawab keluhan konkret di
transkrip ("ikl kepotong").

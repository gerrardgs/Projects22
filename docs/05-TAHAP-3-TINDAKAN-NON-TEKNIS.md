# Tahap 3: Tindakan yang Membutuhkan Manusia

"Tahap 3" adalah daftar pekerjaan yang **tidak bisa dieksekusi dari kode**, karena memerlukan akses
akun, tanda tangan, keputusan bisnis, atau izin pemilik. Semua pekerjaan teknis di repo (skema,
URL contract, crawler, uji paritas, prototipe) sudah berjalan. Pekerjaan teknis itu tetap tidak bisa
dipakai di produksi sebelum butir-butir di bawah selesai, karena seluruhnya adalah isi **Gate 0** dan
**Gate 2** di [02-RENCANA-EKSEKUSI-DAN-MIGRASI.md](02-RENCANA-EKSEKUSI-DAN-MIGRASI.md).

Urutan di bawah adalah urutan prioritas. Data bertanggal adalah hasil observasi publik 25 Sep 2026.

## 0. SELESAI: `lenteratoday.com` kedaluwarsa 8 Oktober 2026

> Pembaruan 11 Des 2026 (RDAP Verisign): domain sudah diperpanjang sampai `2027-10-08T01:57:41Z`,
> perubahan terakhir `2026-11-26`. Nameserver masih `ns1.huaweicloud-dns.*`. Isi di bawah dipertahankan sebagai catatan.

| Fakta | Sumber |
|---|---|
| Tanggal kedaluwarsa di registry: `2026-10-08T01:57:41Z` (13 hari dari 25 Sep 2026) | RDAP Verisign (registry `.com`, sumber otoritatif) |
| Perubahan terakhir di registry: `2025-09-25`, pola perpanjangan tahunan | RDAP Verisign |
| Registrar: CV. Rumahweb Indonesia | WHOIS |
| Status: `clientTransferProhibited` (kunci transfer aktif) | RDAP |

**Artinya**: bila tidak diperpanjang, domain utama bisa berhenti me-resolve setelah tanggal itu.
Kebijakan masa tenggang (grace period) setelah kedaluwarsa berbeda per registrar, jadi jangan
mengandalkannya. Risiko ini **terlepas dari proyek migrasi**; sistem lama pun akan mati.

**Tindakan**: pemilik Lentera memastikan hari ini juga siapa yang memegang akun Rumahweb untuk domain
ini, lalu memperpanjang (sebaiknya beberapa tahun sekaligus). Bila akun dipegang vendor, minta vendor
memperpanjang dengan bukti tertulis, dan catat kejadian ini sebagai bukti untuk butir 1.

**Keluaran**: tangkapan layar invoice perpanjangan + tanggal kedaluwarsa baru di RDAP.

## 1. Verifikasi kepemilikan domain di registrar

**Apa**: memastikan pemegang sah (registrant) setiap domain adalah Lentera, dan Lentera bisa login
ke akun registrarnya.

**Mengapa**: siapa pun yang memegang akun registrar mengendalikan nameserver, sehingga ia
mengendalikan situs. Bila registrant adalah vendor, migrasi tidak bisa dilakukan tanpa kerja sama vendor
atau proses hukum. Ini blocker mutlak (dokumen 04 bagian 3).

**Data yang sudah diketahui**:

| Domain | Registrar | Kedaluwarsa | Status penting |
|---|---|---|---|
| `lenteratoday.com` | CV. Rumahweb Indonesia | 8 Okt 2026 | `clientTransferProhibited` |
| `lentera.co` | GoDaddy.com, LLC | 23 Nov 2027 | `clientUpdateProhibited`, `clientTransferProhibited`, `clientDeleteProhibited`, `clientRenewProhibited` |

Identitas registrant disembunyikan (privasi WHOIS), jadi **tidak bisa** dipastikan dari luar. Status
`clientUpdateProhibited` pada `lentera.co` berarti nameserver tidak bisa diganti sebelum pemegang akun
membuka kunci. Ini prasyarat langsung untuk R2 (`cdn.lentera.co`).

**Siapa**: pemilik Lentera. **Cara**: login ke Rumahweb dan GoDaddy, buka data kontak domain, cocokkan
nama organisasi dan email. Bila tidak punya akses, minta vendor secara tertulis.

**Keluaran**: tabel A di [templates/GATE-0-CHECKLIST.md](templates/GATE-0-CHECKLIST.md) terisi.

## 2. Akses admin GA4, GTM, dan Google Search Console

**Apa**: akun Google milik Lentera (bukan milik vendor) harus berstatus Owner/Administrator.

**Mengapa**: (a) GSC menyimpan daftar URL terindeks yang tidak ada di sitemap, bahan wajib baseline
Gate 1; (b) GA4 menyimpan trafik 90 hari sebagai pembanding pasca-migrasi; (c) bila verifikasi GSC
berbasis DNS dan akun dipegang vendor, akses bisa hilang saat nameserver pindah.

**Cara**: pemegang akun saat ini menambahkan email Lentera. Di GSC melalui menu *Settings, Users and
permissions* (peran Owner); di GA4 melalui *Admin, Account access management*; di GTM melalui *Admin,
User Management*. Nama menu bisa berubah, jadi ikuti versi antarmuka yang berlaku.

**Keluaran**: tabel B checklist Gate 0; ekspor "Pages" dari GSC; ekspor landing page organik 90 hari dari GA4.

## 3. Membaca kontrak vendor lama

**Apa**: mencari pasal kepemilikan data, kewajiban serah terima saat pemutusan, hak cipta kode, dan
masa pemberitahuan pemutusan.

**Mengapa**: Pasal 36 UU 28/2014 menetapkan pencipta ciptaan pesanan adalah pembuatnya kecuali
diperjanjikan lain. Kontrak menentukan apakah Lentera berhak meminta data (Jalur A) dan berapa lama
vendor wajib menjaga server tetap hidup setelah pemberitahuan.

**Siapa**: pemilik Lentera, idealnya bersama kuasa hukum. **Keluaran**: tabel C checklist Gate 0.

## 4. Mengirim surat permintaan data ke vendor

**Apa**: permintaan resmi dump database dan folder media (Jalur A, satu-satunya jalur tanpa syarat).

**Mengapa**: tanpa dump, ETL hanya bisa memakai crawl halaman publik (Jalur C), yang tidak memuat
data internal seperti penulis, draf, dan relasi domain.

**Cara**: isi [templates/SURAT-PERMINTAAN-DATA-VENDOR.md](templates/SURAT-PERMINTAAN-DATA-VENDOR.md),
minta tinjauan kuasa hukum, kirim atas nama Lentera, catat tanggal dan setiap jawaban (dasar PKS
Pasal 10(4)). **Keluaran**: berkas dump + hash SHA-256, atau catatan penolakan tertulis.

## 5. Izin dan jadwal crawl baseline penuh

**Apa**: menjalankan `tools/url-baseline/crawl.mjs` ke seluruh sitemap (~85 ribu URL).

**Mengapa izin diperlukan**: server lama milik vendor menanggung beban request. Crawl tanpa
koordinasi bisa terbaca sebagai serangan dan memicu pemblokiran.

**Estimasi durasi** (asumsi, perlu diukur ulang): dengan setelan default (concurrency 2, jeda 500 ms)
dan waktu respons sekitar 0,5 detik, laju sekitar 2 request/detik, sehingga 85.000 URL membutuhkan
sekitar 11-12 jam. Uji kecil 25 Sep 2026 (1 sitemap + 5 URL) selesai dalam 2,2 detik.

**Keluaran**: `baseline.csv` beku bertanggal, digabung dengan ekspor GSC.

## 5a. Jumlah domain: sudah diputuskan, nama domain belum

Pemilik proyek menetapkan (25 Sep 2026): **8 domain regional**, ditambah domain utama
`lenteratoday.com`, sehingga sistem melayani 9 domain. Catatan: transkrip menyebut "8 database";
bila angka 8 itu sudah termasuk domain utama, satu baris tenant cukup dihapus dari seed. Yang masih
dibutuhkan: **nama host kedelapan domain regional**, registrar, dan status kepemilikannya (butir 1).
Sampai itu diterima, prototipe memakai placeholder `regional-1.example` s.d. `regional-8.example`.

## 6. Dokumen sumber yang belum ada di repo

Isi modul M2-M9 (Lampiran A draf PKS), aturan BR-03 dan BR-05 s.d. BR-10 (BP-LNT-001), serta
Lampiran D. Dokumen ini sengaja tidak ditebak. **Tindakan**: salin dokumen asli ke `docs/sumber/`.

## 7. Data untuk harga

Invoice vendor 6 bulan terakhir (dasar N1: penghematan) dan nilai kontrak tahunan dengan pemda atau
pengiklan (dasar N2: pendapatan yang diamankan). Tanpa keduanya, angka harga di dokumen 03 tetap ilustrasi.

## Ringkasan penanggung jawab

| # | Butir | Penanggung jawab | Tenggat | Menghambat |
|---|---|---|---|---|
| 0 | Perpanjang `lenteratoday.com` | Pemilik Lentera | **Sebelum 8 Okt 2026** | Seluruh operasional |
| 1 | Kepemilikan domain | Pemilik Lentera | Gate 0 | Cutover, R2 |
| 2 | Akses GA4/GTM/GSC | Pemilik Lentera + vendor | Gate 0 | Baseline Gate 1 |
| 3 | Kontrak vendor | Pemilik + kuasa hukum | Gate 0 | Gate 2 |
| 4 | Surat data | Pemilik Lentera | Gate 2 | ETL |
| 5 | Izin crawl penuh | Pemilik + vendor | Gate 1 | Uji paritas produksi |
| 6 | Dokumen sumber | Anda | Segera | PRD lengkap |
| 7 | Data harga | Pemilik Lentera | Sebelum penawaran | Harga final |

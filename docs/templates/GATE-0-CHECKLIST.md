# Checklist Gate 0: Tata Kelola

Isi seluruh kolom. Gate 0 lulus hanya bila semua baris berstatus "Terverifikasi". Hasil checklist
ini sekaligus menjadi isi Lampiran D PKS.

Tanggal pengisian: `[....]` · Pengisi: `[....]`

## A. Domain dan DNS

| Domain | Registrar | Pemegang terdaftar (registrant) | Email akun registrar | Lentera bisa login? | NS saat ini | Status |
|---|---|---|---|---|---|---|
| lenteratoday.com | CV. Rumahweb Indonesia (WHOIS) | disembunyikan | | | ns1.huaweicloud-dns.* (observasi 25 Sep 2026) | **Kedaluwarsa 8 Okt 2026, perpanjang segera** |
| lentera.co | GoDaddy.com, LLC (WHOIS) | disembunyikan | | | ns1.huaweicloud-dns.* (observasi 25 Sep 2026) | Kedaluwarsa 23 Nov 2027; `clientUpdateProhibited` harus dibuka sebelum ganti NS |
| (domain regional 1) | | | | | | |
| (domain regional ...) | | | | | | |

Jumlah domain regional final: **8** (ditetapkan pemilik proyek, 25 Sep 2026). Nama host: `[....]`

Bila registrant bukan Lentera: **hentikan**, eskalasi ke kuasa hukum (di luar lingkup PKS).

## B. Akun analitik dan Search Console

| Akun | ID | Admin saat ini | Lentera punya akses Owner/Admin? | Metode verifikasi GSC | Status |
|---|---|---|---|---|---|
| GA4 | | | | - | |
| GTM | | | | - | |
| GSC lenteratoday.com | | | | Domain property (DNS) / URL-prefix | |

Bila GSC Domain property: nilai TXT `google-site-verification` dicatat di sini: `[....]`
(wajib disalin ke zona Cloudflare sebelum pindah NS).

## C. Kontrak vendor lama

| Pertanyaan | Pasal | Jawaban | Status |
|---|---|---|---|
| Siapa pemilik data (database, media)? | | | |
| Ada kewajiban serah terima data saat pemutusan? | | | |
| Hak cipta kode: ada klausul pengalihan tertulis? (Pasal 36 UU 28/2014) | | | |
| Masa pemberitahuan pemutusan | | | |

## D. Persetujuan

- [ ] Pemilik Lentera menyetujui baseline crawl penuh (sekitar 85 ribu request, jadwal di luar jam sibuk)
- [ ] Surat permintaan data ke vendor terkirim, tanggal: `[....]`

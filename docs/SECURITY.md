# Keamanan

## 1. Temuan observasi pasif sistem lama (25 Sep 2026)

Semua temuan diperoleh dari request publik biasa (header HTTP, DNS). Tidak ada pemindaian port,
uji injeksi, atau akses ke bucket. Temuan ini masukan untuk sistem baru, bukan pekerjaan perbaikan
sistem lama (masih dikuasai vendor).

| Temuan | Bukti | Syarat di sistem baru |
|---|---|---|
| Tanpa `Strict-Transport-Security` | Header respons `https://lenteratoday.com` | HSTS aktif setelah seluruh subdomain siap HTTPS |
| Tanpa `Content-Security-Policy`, `X-Frame-Options`, `X-Content-Type-Options` | Header respons | Header keamanan dasar di edge |
| Versi server terbuka: `nginx/1.18.0 (Ubuntu)` | Header `Server` | Sembunyikan versi |
| `www.lenteratoday.com` menjawab 200, bukan 301 | Request langsung | Satu host kanonik (lihat `tenant_aliases`) |
| HTTP ke HTTPS sudah 301 | Request `http://` | Pertahankan |

## 2. M-06: bucket media terbuka publik

Temuan M-06 berasal dari dokumen sumber dan **sengaja tidak diuji** dalam audit ini. Mengakses
listing bucket pihak lain tanpa otorisasi berpotensi masuk ranah akses sistem elektronik tanpa hak
menurut UU ITE, dan bertentangan dengan Gate 2. BR-11 mewajibkan kerentanan ini tidak diwariskan:

- Bucket R2 baru: **public access hanya lewat custom domain**, listing tidak aktif.
- URL `r2.dev` publik dimatikan untuk produksi.
- Kunci API R2 untuk upload dibatasi ke satu bucket dengan hak tulis minimal.

## 3. Kontrol keamanan aplikasi (terimplementasi dan teruji, 25 Sep 2026)

| Kontrol | Implementasi | Bukti uji |
|---|---|---|
| Password | scrypt N=2^17, r=8, p=1 (minimum OWASP), salt 16 byte, perbandingan waktu-konstan; minimal 12 karakter | Unit test |
| Enumerasi akun | Email tidak dikenal tetap menjalankan hash scrypt penuh; pesan error sama | E2E: judul error identik |
| Penguncian | 5 gagal (password atau 2FA) mengunci 15 menit | Unit + e2e |
| 2FA | TOTP RFC 6238, wajib untuk `admin` dan `redaktur`; secret dienkripsi AES-256-GCM dengan `APP_SECRET`; tag autentikasi dipatok 16 byte | Vektor resmi RFC 4226 (10) dan RFC 6238 (6); tes tag terpotong terbukti gagal tanpa perbaikan |
| Sesi | Token 256 bit, hanya SHA-256 disimpan; `HttpOnly`, `SameSite=Lax`, `__Host-` + `Secure` di HTTPS; umur 12 jam, idle 2 jam; dirotasi setelah 2FA; dibersihkan saat login | E2E logout, MFA gate |
| CSRF | Token sinkron per sesi di header `x-csrf-token` + penolakan `Origin` lintas situs (termasuk login) | E2E 403 |
| Otorisasi | Peran diperiksa di setiap route handler dan halaman admin, tidak bergantung pada proxy | E2E: wartawan dan admin iklan tidak bisa menerbitkan |
| Sanitasi HTML | `sanitize-html` allowlist saat simpan dan saat render; pratinjau editor di iframe `sandbox=""` | Unit + e2e (`onerror` dibuang) |
| Upload | Tipe dan ukuran dibatasi; URL PUT bertanda tangan (SigV4 R2 atau HMAC lokal) berlaku 10 menit; path traversal ditolak; `nosniff` | E2E: tanda tangan palsu 403, `text/html` 415 |
| Redirect | Hanya path relatif satu domain; `//host` ditolak (open redirect); rantai dan loop ditolak | Unit |
| Header | HSTS, `nosniff`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`; tanpa `X-Powered-By` | Observasi respons |
| Database | Semua query berparameter; akun aplikasi hanya DML | E2E MySQL dengan akun terbatas |
| Rahasia | Hanya environment variable (`.env.example` tanpa nilai); `.gitignore` menolak `.env*` | Pemeriksaan pohon git |

## 3a. Hasil pemindaian (25 Sep 2026)

| Alat | Cakupan | Hasil |
|---|---|---|
| `npm audit --omit=dev --audit-level=high` | Dependensi produksi `apps/web` | 0 kerentanan |
| Semgrep OSS (`p/typescript`, `p/nodejs`, `p/secrets`; 111 aturan, 159 berkas) | Seluruh repo | Awal: 5 temuan. 1 nyata (`gcm-no-tag-length`), **diperbaiki**. 4 `dangerouslySetInnerHTML` ditinjau: semuanya melewati sanitizer atau JSON-LD dengan `<` di-escape, diberi anotasi `nosemgrep` beralasan. Akhir: 0 temuan |
| CodeQL | Dijalankan di GitHub Actions | Belum berjalan (repo belum di-push) |

Batas: Semgrep melaporkan 2 berkas yang hanya ter-parse sebagian (keterbatasan parser untuk sintaks
TypeScript tertentu); aturan tetap dijalankan pada bagian yang ter-parse.

## 4. Kode hasil AI

Studi empiris melaporkan proporsi kode rentan yang material pada keluaran asisten AI (rincian di
[DOCUMENTATION.md](DOCUMENTATION.md) bagian 4). Aturan: setiap perubahan dari AI melewati review manusia,
linter, dan pemindaian statis (mis. CodeQL atau Semgrep) sebelum digabung. Tiga area kritis (ETL,
URL contract, cutover) wajib ditinjau penanggung jawab teknis.

## 5. Data pribadi

Data akun wartawan dan pengguna tunduk pada UU 27/2022 tentang Pelindungan Data Pribadi
(sudah dirujuk PKS Pasal 14). Implikasi teknis minimum: simpan hanya data yang dibutuhkan, hash
kata sandi dengan algoritma lambat (implementasi: scrypt dengan parameter minimum OWASP), log akses admin, dan prosedur
penghapusan akun.

## 6. Checklist sebelum cutover

- [x] Header keamanan di aplikasi terverifikasi dengan request nyata (edge Cloudflare: menunggu cutover)
- [ ] Bucket R2 tanpa listing publik; `r2.dev` produksi nonaktif (menunggu akun Cloudflare)
- [x] 2FA wajib untuk admin/redaktur ditegakkan kode (pendaftaran akun nyata: saat go-live)
- [x] Pemindaian dependensi dan statis bersih (npm audit 0, Semgrep 0)
- [ ] `APP_SECRET` produksi dibuat acak dan disimpan di secret manager platform
- [ ] Backup DB dan uji restore berhasil (menunggu hosting)

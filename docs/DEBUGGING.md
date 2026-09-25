# Debugging dan Runbook Diagnosis

Setiap bagian berisi gejala, perintah diagnosis, penyebab yang paling mungkin, dan perbaikan.
Perintah memakai alat standar (`curl`, `dig`, `mysql`) agar bisa dijalankan dari laptop mana pun.

## 1. Alur triase

1. **Tentukan cakupan**: satu URL, satu domain, atau semua domain?
2. **Tentukan lapisan**: DNS, edge (Cloudflare), aplikasi (proxy dan halaman), atau database.
3. **Reproduksi dengan `curl -sI`**, bukan browser. Browser menyimpan cache redirect 301.
4. **Bandingkan dengan baseline** (`baseline.csv`) untuk tahu status yang seharusnya.

## 2. URL lama menjawab 404

```bash
curl -s -o /dev/null -w '%{http_code} %{redirect_url}\n' 'https://DOMAIN/post/item/ID/SLUG'
```

| Penyebab | Cara memastikan | Perbaikan |
|---|---|---|
| Artikel tidak terhubung ke tenant itu | `SELECT * FROM article_tenants WHERE article_id = ID;` | Tambah baris untuk tenant yang benar |
| Artikel tidak terimpor | `SELECT id, status FROM articles WHERE id = ID;` | Ulangi ETL untuk ID itu; cek rekonsiliasi Gate 2 |
| Status bukan `published` | Query yang sama | Perbaiki status |
| Pola URL tak beraturan | Path tidak cocok pola ID | Tambah baris `legacy_url_lookup` |
| Host tidak dikenal | Respons berisi "Domain tidak dikenal" | Tambah ke `tenants` atau `tenant_aliases` |

## 3. Redirect salah: 308/307, rantai, atau loop

```bash
curl -sIL --max-redirs 5 'https://DOMAIN/PATH' | grep -iE '^(HTTP|location)'
```

- **308 atau 307**: request tidak melewati `src/proxy.ts`. Periksa `config.matcher` di proxy, dan pastikan
  `skipTrailingSlashRedirect: true` masih ada di `next.config.ts`. Helper `redirect()`,
  `permanentRedirect()`, dan `redirects` di Next.js hanya menghasilkan 307/308, jadi jangan dipakai
  untuk URL lama.
- **Rantai (lebih dari satu hop)**: biasanya aturan redirect di Cloudflare ditambah redirect aplikasi.
  Satu tempat saja yang boleh me-redirect path; edge hanya untuk host alias dan HTTPS.
- **Loop**: `target_path` di `legacy_url_lookup` menunjuk path yang juga ada sebagai `legacy_path`.
  Constraint `chk_lul_no_self` hanya mencegah loop satu langkah. Cari loop dua langkah:

```sql
SELECT a.legacy_path, a.target_path FROM legacy_url_lookup a
JOIN legacy_url_lookup b ON b.tenant_id = a.tenant_id AND b.legacy_path = a.target_path;
```

## 4. Canonical salah atau duplikasi lintas domain

```bash
curl -s 'https://DOMAIN/post/item/ID/SLUG' | grep -oE '<link rel="canonical"[^>]*>'
```

Canonical harus menunjuk `tenants.hostname` dari `articles.primary_tenant_id`. Bila salah, periksa kolom
itu. Bila sebuah domain regional tampil di hasil Google untuk artikel milik domain utama, penyebabnya
hampir selalu canonical yang salah.

## 5. DNS dan cutover

```bash
dig +short NS DOMAIN                        # nameserver yang dilihat resolver saat ini
dig +norec NS DOMAIN @a.gtld-servers.net    # delegasi di registry .com (TTL 172800 = 48 jam)
dig DOMAIN A @NS_LAMA ; dig DOMAIN A @NS_BARU   # bandingkan jawaban kedua zona
dig +trace DOMAIN                           # jalur resolusi lengkap
```

| Gejala | Penyebab | Perbaikan |
|---|---|---|
| Sebagian pengguna masih ke server lama setelah T-0 | Record di zona lama belum diubah, resolver masih memakai delegasi lama | Samakan record di kedua zona sampai T+14 hari (dokumen 02 Gate 4) |
| Nameserver tidak bisa diganti di registrar | Status `clientUpdateProhibited` | Pemegang akun membuka kunci di registrar |
| GSC kehilangan verifikasi | TXT `google-site-verification` tidak disalin | Salin TXT ke zona Cloudflare, verifikasi ulang |
| Domain berhenti me-resolve | Domain kedaluwarsa | Cek `curl -s https://rdap.verisign.com/com/v1/domain/DOMAIN`, perpanjang |

## 6. Media `cdn.lentera.co`

```bash
curl -sI 'https://cdn.lentera.co/c/newscenter/news/2609/NAMA.jpg' | grep -iE '^(HTTP|server|cf-)'
```

- **404 dari R2**: object key berbeda dari path lama (huruf besar/kecil, karakter `=` di nama). Bandingkan
  dengan `media_assets.object_key`, yang disimpan dengan collation `utf8mb4_bin`.
- **Custom domain tidak bisa dipasang**: zona `lentera.co` belum aktif di akun Cloudflare yang sama dengan bucket.

## 7. Impor database gagal

| Pesan | Penyebab | Perbaikan |
|---|---|---|
| `Incorrect datetime value: '0000-00-00'` | `NO_ZERO_DATE` di `sql_mode` default 8.4 | Muat ke `staging_raw` dengan `sql_mode=''`, bersihkan saat ETL |
| `Data too long for column` | `STRICT_TRANS_TABLES` | Sama; periksa charset kolom sumber |
| `Plugin 'mysql_native_password' is not loaded` | Plugin nonaktif di 8.4 | Buat user baru dengan `caching_sha2_password`; jangan impor tabel `mysql.*` |
| Karakter rusak (`Ã©`) | Dump `latin1` dibaca sebagai `utf8mb4` | Tentukan charset sumber per kolom sebelum konversi |

## 8. Aplikasi (Next.js 16)

| Gejala | Diagnosis | Perbaikan |
|---|---|---|
| Semua halaman 404 "Domain tidak dikenal" | Host header tidak cocok dengan `tenants` | Di lokal pakai `localhost` atau `{code}.localhost`; di produksi cek `tenant_aliases` |
| Tenant salah di halaman | Header `x-tenant-code` tidak diset | Path dikecualikan dari `config.matcher` proxy (mis. `sitemap*`); halaman itu memakai fallback Host |
| Halaman lambat dengan MySQL | Query per request tanpa cache | Aktifkan cache edge; periksa `EXPLAIN` untuk `ix_at_tenant` dan `ix_articles_published` |
| `vitest` gagal "Cannot find module rolldown-binding" | Binding native opsional tidak terpasang (bug dependensi opsional npm) | `rm -rf node_modules package-lock.json && npm install` |
| Screenshot mobile headless terpotong | Chrome headless memaksa lebar minimum 500 px | Pakai emulasi perangkat via DevTools Protocol, bukan `--window-size` |
| Tes multi-domain lolos padahal salah | `fetch` Node membuang header `Host` kustom | Pakai `node:http` untuk klien uji (lihat `scripts/e2e-admin.mjs`) |
| Build gagal `LayoutProps` tidak ditemukan | Tipe hasil generate di `.next` belum ada | Jalankan `npm run build` atau `next dev` sekali, atau pakai tipe props eksplisit |

## 9. News Center (admin)

| Gejala | Diagnosis | Perbaikan |
|---|---|---|
| `403 csrf` pada semua simpan | Token CSRF lama setelah 2FA (sesi dirotasi) | Muat ulang halaman; klien memakai token dari `/api/v1/auth/me` |
| `403 bad-origin` | Request datang dari domain lain, atau proxy balik mengubah `Host` | Pastikan proxy meneruskan `Host` asli; admin diakses dari satu host |
| `403 mfa-required` | Admin/redaktur belum lulus 2FA di sesi ini | Login ulang dan masukkan kode |
| `429 locked` | 5 kali gagal password atau kode | Tunggu 15 menit, atau admin mengosongkan `locked_until` dan `failed_logins` |
| Kode 2FA selalu salah | Jam server atau ponsel melenceng lebih dari 30 detik | Sinkronkan NTP server; periksa pengaturan waktu otomatis di ponsel |
| Pengguna kehilangan ponsel 2FA | - | Admin: `UPDATE users SET totp_enabled = 0, totp_secret_enc = NULL WHERE email = ...;` lalu `DELETE FROM sessions WHERE user_id = ...;`. Pengguna mendaftar ulang saat login |
| `APP_SECRET is required in production` | Variabel belum diset | Set di platform. **Mengganti `APP_SECRET` membatalkan semua secret 2FA**, sehingga semua pengguna wajib mendaftar ulang |
| Artikel terbit tapi domain regional masih lama | Cache | Periksa `redis-cli GET lentera:v:{tenantId}` naik setelah publikasi; bila Redis mati, aplikasi membaca DB langsung |
| Upload gagal `403` ke R2 | Header `content-type` berbeda dari yang ditandatangani, atau URL kedaluwarsa (10 menit) | Kirim header persis dari respons `/media/uploads` |
| Upload gagal CORS di browser | Aturan CORS bucket R2 belum mengizinkan `PUT` dari domain admin | Tambah origin admin dan metode `PUT` di pengaturan CORS bucket |

## 10. Rollback cutover

Kembalikan record A/CNAME di Cloudflare ke nilai lama (TTL 300 detik, efektif dalam menit). Jangan
mengubah nameserver kembali saat insiden: perubahan NS butuh hingga 48 jam untuk menyebar.

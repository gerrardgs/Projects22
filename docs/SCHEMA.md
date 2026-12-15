# Skema Data

Sumber kebenaran: [`db/schema.sql`](../db/schema.sql) (MySQL 8.4 LTS, tervalidasi di 8.4.7).
Dokumen ini menjelaskan kontrak tiap tabel dan aturan bisnis yang ditegakkannya.

## Diagram relasi

```mermaid
erDiagram
  tenants ||--o{ tenant_aliases : "301 ke host kanonik"
  tenants ||--|| tenant_configs : "iklan, logo, analytics"
  tenants ||--o{ article_tenants : "tampil di"
  articles ||--o{ article_tenants : "ditampilkan"
  tenants ||--o{ articles : "primary_tenant_id (canonical)"
  categories ||--o{ articles : ""
  users ||--o{ articles : "author"
  tenants ||--o{ pages : ""
  tenants ||--o{ legacy_url_lookup : ""
  articles ||--o{ publish_log : ""
  articles ||--o{ article_categories : "kategori tambahan"
  articles ||--o{ article_tags : ""
  tags ||--o{ article_tags : ""
  articles ||--|| article_stats : "hitungan baca"
  tenants ||--o{ ad_banners : "banner per slot"
  users ||--o{ sessions : ""
  users ||--o{ idempotency_keys : ""
```

## Kontrak per tabel

| Tabel | Aturan yang ditegakkan | Catatan |
|---|---|---|
| `tenants` | Satu baris per domain; `hostname` unik | Jumlah baris final menunggu Gate 0 (6, 7, atau 8 domain) |
| `tenant_aliases` | Host tambahan yang harus 301 ke host kanonik | `www.lenteratoday.com` saat ini menjawab 200 (duplikasi host); sistem baru 301 |
| `tenant_configs` | `ad_slots_config` wajib objek JSON (CHECK) | Menggantikan login ke 8 dashboard untuk iklan/logo |
| `users` | Email unik; peran `admin`, `redaktur`, `wartawan`, `iklan`; `password_hash` scrypt; `totp_secret_enc` AES-256-GCM; `failed_logins`, `locked_until` untuk penguncian | `legacy_id` untuk memetakan penulis lama |
| `categories` | `id` = ID kategori lama; slug peka huruf (`utf8mb4_bin`) | `/category/29/Headline` |
| `pages` | Halaman statis `/post/{id}/{Name}`; PK `(tenant_id, id)` karena ID lama berasal dari 8 database terpisah dan bisa sama antar-domain | Contoh terobservasi: `/post/86/Iklan`. Catatan: `About-Us` terobservasi di `/post/item/59/About-Us`, yaitu pola artikel, jadi disimpan di `articles` |
| `articles` | **BR-02**: `id` = ID artikel lama; slug beku sejak `first_published_at` terisi; `published` wajib punya `published_at` (CHECK); `kind` `news`/`reel` dengan `video_object_key` | `ai_assisted` untuk keterbukaan sesuai Peraturan Dewan Pers 1/PERATURAN-DP/I/2025 |
| `article_tenants` | **BR-04**: satu artikel, banyak domain, tanpa salinan; PK `(article_id, tenant_id)` mencegah duplikat | Menggantikan tombol "sync" (M-03) |
| `media_assets` | `object_key` identik dengan path CDN lama, unik, peka huruf | `sha256` untuk verifikasi salinan bucket |
| `legacy_url_lookup` | Satu langkah 301; target tidak boleh sama dengan sumber (CHECK) | Kunci hash SHA-256 karena path bisa melebihi batas panjang indeks |
| `article_stats` | Penghitung baca untuk "Terpopuler", terpisah dari `articles` agar tulis berfrekuensi tinggi tidak mengunci baris konten | Ditambahkan saat membangun prototipe |
| `article_categories` | Kategori tambahan; kategori utama tetap di `articles.category_id` | Artikel muncul di listing kanal tambahan |
| `tags`, `article_tags` | Slug tag unik, peka huruf | Halaman `/tag/{slug}` adalah URL baru |
| `ad_banners` | Tautan hanya `http(s)` dan jendela tayang harus berurutan (CHECK); `id` mempertahankan ID banner lama | `/main/banner_ref/{id}` lama tetap hidup (ID terobservasi: 76, 82-84, 87, 88) |
| `sessions` | Hanya SHA-256 token yang disimpan | Kebocoran database tidak membocorkan sesi aktif |
| `idempotency_keys` | Kunci `(user_id, key_sha256)` | Dibersihkan setelah 24 jam |
| `publish_log` | Jejak audit append-only | Siapa menerbitkan apa ke domain mana |

## Aturan canonical lintas domain

Artikel yang tampil di lebih dari satu domain adalah konten duplikat lintas host. Setiap halaman
artikel di domain mana pun wajib memasang:

```html
<link rel="canonical" href="https://{tenants.hostname of primary_tenant_id}/post/item/{id}/{slug}">
```

Tanpa ini, domain regional bersaing dengan `lenteratoday.com` untuk artikel yang sama.

## Kolom warisan sistem lama

`categories` dan `articles` membawa kolom tambahan dari `jw_blog_category` dan `jw_blog` (pohon kanal,
urutan menu, warna, unggulan, lampiran e-paper, meta SEO, ID News Center, penulis lama, `legacy_extra`).
Pemetaan lengkap: [VENDOR-DUMP-AUDIT.md](VENDOR-DUMP-AUDIT.md) bagian 3.

## Hal yang dimodelkan dengan asumsi (wajib dicek saat dump vendor diterima)

| Model | Dasar observasi (25 Sep 2026) | Asumsi yang belum terverifikasi |
|---|---|---|
| Reels sebagai artikel `kind = reel` | `/reels/{id}` dan `/post/item/{id}` dengan ID yang sama sama-sama menjawab 200 | Di database vendor, reels mungkin disimpan di tabel terpisah |
| E-paper sebagai kategori 37 | `/category/37/EPaper` dan `/category/37/News-EPaper` | Berkas PDF e-paper belum terlihat strukturnya |
| Tag dan kategori tambahan | Tidak ada halaman tag di situs lama | Dump mungkin tidak memuat tag sama sekali |
| Banner dengan ID lama | Tautan `/main/banner_ref/{id}` di beranda | Tabel banner vendor dan tujuan kliknya belum diketahui |
| Kategori dan artikel | **Terverifikasi dengan dump 15 Des 2026** untuk tabel `jw_blog_category` dan `jw_blog` | ID artikel 2025 ke atas di dump berbeda dengan live; dump produksi dibutuhkan ([audit](VENDOR-DUMP-AUDIT.md) 4.1) |

Skema tervalidasi di mysqld 8.4.7: 18 tabel; `smoke-test.sql` membuktikan 8 constraint negatif
menolak data salah.

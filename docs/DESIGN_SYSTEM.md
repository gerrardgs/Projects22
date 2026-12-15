# Design System

Status: **draf struktur**. Token warna dan tipografi di bawah adalah placeholder netral karena
panduan merek resmi Lentera belum tersedia di repo. Struktur token, skala, dan komponen bersifat
final; nilainya menunggu aset merek.

## 1. Token

```css
:root {
  /* Warna: placeholder, ganti dengan palet resmi */
  --color-brand: #0b5cad;
  --color-brand-contrast: #ffffff;
  --color-text: #1a1a1a;
  --color-text-muted: #5c5c5c;
  --color-surface: #ffffff;
  --color-surface-alt: #f4f5f7;
  --color-border: #d9dce1;
  --color-danger: #b42318;

  /* Tipografi */
  --font-sans: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
  --font-serif: Georgia, "Times New Roman", serif;   /* opsional untuk isi artikel */
  --text-sm: 0.875rem;
  --text-base: 1rem;       /* 16 px, batas minimum isi artikel */
  --text-lg: 1.125rem;
  --text-xl: 1.5rem;
  --text-2xl: 2rem;
  --leading-body: 1.6;

  /* Spasi: kelipatan 4 px */
  --space-1: 0.25rem; --space-2: 0.5rem; --space-3: 0.75rem;
  --space-4: 1rem;    --space-6: 1.5rem; --space-8: 2rem;

  --radius: 6px;
  --measure: 70ch;         /* lebar baris artikel */
}
```

Setiap pasangan teks/latar wajib diuji kontras WCAG 2.1 AA sebelum token final disahkan.

## 2. Slot iklan (anti-CLS)

Ukuran mengikuti format standar IAB yang umum dipakai. Kontainer memesan ruang dengan
`aspect-ratio`; materi iklan yang lebih kecil diletakkan di tengah, tidak mengubah tinggi kontainer.

Katalog posisi ada di `apps/web/src/lib/ads.ts`. Setiap domain memilih sendiri posisi yang aktif dan ukurannya
(lihat [ARCHITECTURE.md](ARCHITECTURE.md) bagian 5.2). Ukuran bawaan:

| Posisi | Ukuran bawaan | Tampil di |
|---|---|---|
| `home-top` | 728 x 90 | Beranda, atas (desktop) |
| `home-top-mobile` | 320 x 100 | Beranda, atas (ponsel) |
| `home-middle` | 300 x 250 | Beranda, tengah |
| `article-inline` | 300 x 250 | Artikel, di sela paragraf |
| `article-sidebar` | 300 x 600 | Artikel, samping (desktop) |
| `listing-sidebar` | 300 x 250 | Kanal, tag, indeks: samping |

```css
.ad-slot { aspect-ratio: var(--ad-w) / var(--ad-h); width: 100%; max-width: calc(var(--ad-w) * 1px);
           margin-inline: auto; overflow: hidden; background: var(--color-surface-alt); }
```

Nilai `--ad-w`/`--ad-h` dibaca dari `tenant_configs.ad_slots_config`.

## 3. Komponen inti

| Komponen | Varian | Catatan |
|---|---|---|
| `ArticleCard` | besar, sedang, daftar | Gambar dengan dimensi tetap |
| `ArticleBody` | - | Sanitasi HTML lama; lebar `--measure` |
| `CategoryNav` | desktop, drawer ponsel | Urutan kategori dari data, bukan hardcode |
| `AdSlot` | 4 ukuran di atas | Wajib pesan ruang |
| `DomainPicker` (admin) | - | Pemilih tenant aktif |
| `PublishTargets` (admin) | - | Centang domain, tandai primer |
| `Button`, `Input`, `Select`, `Alert` | primer, sekunder, bahaya | Fokus terlihat |

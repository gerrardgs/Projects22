// Expands ARTICLE_ROWS into full sample articles. Deterministic: same input, same output,
// so the memory store, the MySQL seed, and the tests always agree.

import type { Article, Page, Tag } from '../types';
import { ARTICLE_ROWS, TAGS, TAGS_BY_CATEGORY } from './data';

// Legacy slug style observed on lenteratoday.com: keep casing, drop punctuation, spaces to hyphens.
export function legacySlug(title: string): string {
  return title
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
}

const POOLS: Record<string, string[]> = {
  civic: [
    'Kebijakan ini disusun setelah serangkaian rapat koordinasi lintas dinas. Pemerintah daerah menyatakan evaluasi dilakukan setiap pekan dengan melibatkan perwakilan warga.',
    'Sejumlah warga yang ditemui menyambut baik langkah tersebut, tetapi meminta sosialisasi dilakukan lebih awal agar tidak menimbulkan kebingungan di lapangan.',
    'Data yang dihimpun menunjukkan persoalan ini sudah berulang dalam tiga tahun terakhir. Karena itu, penanganan kali ini diarahkan pada akar masalah, bukan sekadar gejala.',
    'Anggota dewan yang membidangi urusan ini meminta laporan pelaksanaan dibuka ke publik. Menurutnya, keterbukaan data mempermudah pengawasan.',
    'Pengamat kebijakan publik menilai keberhasilan program bergantung pada konsistensi pelaksanaan dan kesediaan pemerintah mengoreksi langkah bila hasilnya tidak sesuai target.',
  ],
  sport: [
    'Pertandingan berjalan dengan tempo tinggi sejak menit awal. Kedua tim saling menekan dan menciptakan sejumlah peluang yang belum berbuah gol hingga turun minum.',
    'Selepas laga, pelatih memuji mental bertanding para pemain yang tidak mengendur meski sempat tertinggal.',
    'Dukungan suporter memenuhi tribun. Panitia pelaksana mencatat penonton tertib dan proses keluar stadion berlangsung lancar.',
    'Hasil ini menjaga peluang tim untuk bersaing di papan atas klasemen. Laga berikutnya dijadwalkan pekan depan di kandang lawan.',
    'Pembinaan usia muda dinilai mulai menunjukkan hasil. Beberapa pemain inti merupakan lulusan akademi lokal.',
  ],
  world: [
    'Para pejabat yang hadir menekankan pentingnya kerja sama kawasan untuk menghadapi tantangan yang melampaui batas negara.',
    'Pernyataan bersama yang dirilis usai pertemuan memuat sejumlah komitmen, namun rincian pelaksanaannya masih akan dibahas di tingkat teknis.',
    'Pengamat hubungan internasional menilai hasil pertemuan ini sebagai langkah awal yang perlu diikuti mekanisme pemantauan yang jelas.',
    'Dampaknya bagi Indonesia diperkirakan terasa pada sektor perdagangan dan ketahanan pangan dalam beberapa bulan ke depan.',
    'Pemerintah menyatakan akan terus memantau perkembangan dan menyiapkan langkah antisipasi bila diperlukan.',
  ],
  economy: [
    'Pelaku usaha menyebut permintaan mulai pulih, meski kenaikan biaya bahan baku masih menjadi tantangan utama.',
    'Data dinas terkait menunjukkan tren positif dalam dua kuartal terakhir. Namun, pemerataan manfaat ke usaha kecil masih perlu didorong.',
    'Ekonom daerah menyarankan agar dukungan pembiayaan disertai pendampingan manajemen, bukan hanya penyaluran dana.',
    'Konsumen diimbau membandingkan harga dan memanfaatkan program resmi pemerintah untuk mendapatkan harga yang wajar.',
    'Ke depan, digitalisasi dinilai menjadi kunci agar produk lokal menjangkau pasar yang lebih luas.',
  ],
  life: [
    'Bagi banyak orang, kebiasaan kecil yang dilakukan secara konsisten memberi dampak lebih besar daripada perubahan drastis yang tidak bertahan lama.',
    'Para pegiat komunitas mengatakan kuncinya adalah membuat kegiatan terasa menyenangkan sehingga orang datang kembali tanpa dipaksa.',
    'Ahli yang dimintai pendapat mengingatkan agar informasi dari media sosial selalu diperiksa ulang ke sumber yang kredibel.',
    'Biaya yang dikeluarkan relatif terjangkau. Sebagian besar kebutuhan bisa dipenuhi dari bahan yang tersedia di sekitar rumah.',
    'Pengunjung disarankan datang pada pagi hari untuk menghindari keramaian dan menikmati suasana yang lebih tenang.',
  ],
  people: [
    'Setiap pagi, rutinitas itu dimulai sebelum matahari terbit. Tidak ada yang istimewa, katanya, selain keinginan untuk terus bermanfaat.',
    'Tetangga sekitar mengenalnya sebagai sosok yang ringan tangan. Banyak yang pernah dibantu tanpa diminta imbalan.',
    'Perubahan zaman tidak membuatnya berhenti. Ia justru belajar hal baru agar tetap bisa melayani generasi yang berbeda.',
    'Ketika ditanya soal rencana ke depan, ia hanya tersenyum. Baginya, yang penting adalah menjalani hari ini sebaik mungkin.',
    'Kisah seperti ini jarang masuk berita utama, padahal dari sinilah wajah sebuah kota sebenarnya terbentuk.',
  ],
  opinion: [
    'Persoalan ini sering dibicarakan, tetapi jarang dibahas dengan data yang memadai. Akibatnya, perdebatan berputar pada asumsi.',
    'Ada tiga hal yang perlu dipisahkan: apa yang sudah terbukti, apa yang masih dugaan, dan apa yang sekadar harapan.',
    'Kebijakan yang baik bukan yang paling ambisius, melainkan yang bisa diukur, diuji, dan dikoreksi.',
    'Warga tidak menuntut kesempurnaan. Yang diminta adalah kejujuran tentang apa yang berhasil dan apa yang belum.',
    'Pada akhirnya, kepercayaan publik dibangun dari konsistensi kecil yang dijaga bertahun-tahun.',
  ],
};

const POOL_BY_CATEGORY: Record<number, keyof typeof POOLS> = {
  29: 'civic', 9: 'civic', 10: 'civic', 14: 'civic', 15: 'civic', 11: 'civic',
  17: 'sport', 30: 'life', 16: 'world', 13: 'economy', 27: 'economy', 28: 'economy',
  24: 'life', 23: 'life', 26: 'life', 25: 'life', 85: 'life',
  12: 'people', 22: 'people', 19: 'opinion', 21: 'opinion', 20: 'opinion', 37: 'civic',
};

const SUBHEADS = ['Langkah berikutnya', 'Suara dari lapangan', 'Apa kata data', 'Catatan penting'];

function bodyFor(i: number, excerpt: string, pool: string[]): string {
  const pick = (k: number) => pool[(i + k) % pool.length];
  const parts = [
    `<p>${excerpt}</p>`,
    `<p>${pick(0)}</p>`,
    `<p>${pick(1)}</p>`,
    `<h2>${SUBHEADS[i % SUBHEADS.length]}</h2>`,
    `<p>${pick(2)}</p>`,
    i % 3 === 0 ? `<blockquote><p>${pick(3)}</p></blockquote>` : `<p>${pick(3)}</p>`,
    `<p>${pick(4)}</p>`,
  ];
  return parts.join('\n');
}

// Anchor keeps output stable across runs: 25 Sep 2026 15:00 WIB.
const ANCHOR = Date.UTC(2026, 8, 25, 8, 0, 0);
export const FIRST_ID = 238101;

export function buildArticles(): Article[] {
  return ARTICLE_ROWS.map(([categoryId, authorId, title, excerpt, tenantIds, aiAssisted, flag, tags], i) => {
    const published = flag !== 'draft';
    const at = new Date(ANCHOR - i * 97 * 60_000).toISOString();
    return {
      id: FIRST_ID + i,
      primaryTenantId: tenantIds[0],
      categoryId,
      authorId,
      title,
      slug: legacySlug(title),
      excerpt,
      bodyHtml: bodyFor(i, excerpt, POOLS[POOL_BY_CATEGORY[categoryId] ?? 'civic']),
      status: published ? 'published' : 'draft',
      publishedAt: published ? at : null,
      firstPublishedAt: published ? at : null,
      updatedAt: at,
      aiAssisted: Boolean(aiAssisted),
      kind: flag === 'reel' ? 'reel' : 'news',
      videoObjectKey: null, // sample reels ship without a video file; pages fall back to the illustration
      coverObjectKey: null,
      tenantIds: published ? tenantIds : [],
      extraCategoryIds: categoryId === 29 ? [9] : [],
      tagIds: (tags ?? TAGS_BY_CATEGORY[categoryId] ?? []).map((t) => t + 1),
      views: published ? ((i * 7919) % 5000) + (i < 6 ? 6000 : 0) : 0,
    };
  });
}

export const buildTags = (): Tag[] => TAGS.map((name, i) => ({ id: i + 1, name, slug: legacySlug(name) }));

export function buildPages(): Page[] {
  // Same legacy id on every domain: pages are keyed by (tenant_id, id).
  return Array.from({ length: 9 }, (_, i) => i + 1).map((tenantId) => ({
    id: 86,
    tenantId,
    title: 'Iklan',
    slug: 'Iklan',
    bodyHtml:
      '<p>Pemasangan iklan untuk seluruh domain jaringan Lentera kini dikelola dari satu dashboard. ' +
      'Slot tersedia dalam format 728 x 90, 320 x 100, 300 x 250, dan 300 x 600.</p>' +
      '<p>Halaman ini adalah contoh pada prototipe.</p>',
  }));
}

// Irregular legacy URLs mapped to canonical targets (legacy_url_lookup).
export const LEGACY_URLS: Array<[number, string, string]> = [
  [1, '/berita/rekayasa-lalu-lintas.html', `/post/item/${FIRST_ID}/${legacySlug(ARTICLE_ROWS[0][2])}`],
];

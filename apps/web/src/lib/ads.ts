import type { AdSlots, Banner, User } from './types';

// Every ad space the templates can show. Each domain (pusat and every cabang) chooses its own subset,
// sizes and creatives in tenant_configs.ad_slots_config and ad_banners: nothing is shared between domains
// (request from tim Lentera, 15 Dec 2026). A placement missing from a domain's config is not rendered at all.
export const PLACEMENTS = {
  'home-top': { label: 'Beranda: atas (desktop)', page: 'beranda', width: 728, height: 90 },
  'home-top-mobile': { label: 'Beranda: atas (HP)', page: 'beranda', width: 320, height: 100 },
  'home-middle': { label: 'Beranda: tengah', page: 'beranda', width: 300, height: 250 },
  'article-inline': { label: 'Artikel: di tengah isi', page: 'artikel', width: 300, height: 250 },
  'article-sidebar': { label: 'Artikel: samping (desktop)', page: 'artikel', width: 300, height: 600 },
  'listing-sidebar': { label: 'Kanal, tag, indeks: samping', page: 'daftar', width: 300, height: 250 },
} as const;

export type PlacementCode = keyof typeof PLACEMENTS;
export const PLACEMENT_CODES = Object.keys(PLACEMENTS) as PlacementCode[];

// New domains start with every placement at its standard size; the ad team then switches off or resizes per domain.
export const defaultAdSlots = (): AdSlots =>
  Object.fromEntries(PLACEMENT_CODES.map((k) => [k, { width: PLACEMENTS[k].width, height: PLACEMENTS[k].height }]));

export class AdValidationError extends Error {}
const fail = (m: string): never => { throw new AdValidationError(m); };

export function validateAdSlots(input: unknown): AdSlots {
  if (!input || typeof input !== 'object' || Array.isArray(input)) fail('ad slots harus berupa objek');
  const out: AdSlots = {};
  for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
    if (!(PLACEMENT_CODES as string[]).includes(k)) fail(`posisi iklan tidak dikenal: ${k}`);
    const w = Number((v as AdSlots[string])?.width), h = Number((v as AdSlots[string])?.height);
    if (!Number.isInteger(w) || !Number.isInteger(h) || w < 1 || h < 1 || w > 2000 || h > 2000) {
      fail(`slot ${k}: width dan height wajib bilangan bulat 1-2000 (anti-CLS)`);
    }
    out[k] = { width: w, height: h };
  }
  return out;
}

// Google AdSense units are stored as two validated identifiers and rendered by a fixed template.
// No HTML or script from the ad team ever reaches the page, so an ad account cannot inject code.
export const ADSENSE_CLIENT = /^ca-pub-\d{10,20}$/;
export const ADSENSE_SLOT = /^\d{6,16}$/;

export function validateCreative(b: Pick<Banner, 'kind' | 'adsenseClient' | 'adsenseSlot' | 'imageObjectKey' | 'targetUrl'>) {
  if (b.kind !== 'image' && b.kind !== 'adsense') fail('jenis iklan harus image atau adsense');
  if (b.kind === 'adsense') {
    if (!ADSENSE_CLIENT.test(b.adsenseClient ?? '')) fail('ID publisher AdSense harus berbentuk ca-pub-diikuti angka');
    if (!ADSENSE_SLOT.test(b.adsenseSlot ?? '')) fail('ID unit iklan AdSense harus angka 6-16 digit');
    if (b.imageObjectKey || b.targetUrl) fail('iklan AdSense tidak memakai gambar atau tautan sendiri');
  } else if (b.adsenseClient || b.adsenseSlot) {
    fail('iklan gambar tidak memakai ID AdSense');
  }
  if (b.targetUrl && !/^https?:\/\/[^\s]+$/.test(b.targetUrl)) fail('target URL harus http(s)');
}

// ads.txt per domain (IAB Tech Lab ads.txt 1.1): record lines "domain, account id, DIRECT|RESELLER[, cert id]",
// variable lines (contact=, subdomain=, ownerdomain=, managerdomain=, inventorypartnerdomain=), comments, blanks.
const RECORD = /^[a-z0-9.-]+\.[a-z]{2,}\s*,\s*[A-Za-z0-9._-]+\s*,\s*(DIRECT|RESELLER)\s*(,\s*[A-Za-z0-9]+)?\s*(#.*)?$/i;
const VARIABLE = /^(contact|subdomain|ownerdomain|managerdomain|inventorypartnerdomain)=\S.*$/i;

export function validateAdsTxt(input: unknown): string | null {
  if (input === null || input === undefined) return null;
  if (typeof input !== 'string') fail('ads.txt harus berupa teks');
  const text = (input as string).replace(/\r\n?/g, '\n').trim();
  if (!text) return null;
  if (text.length > 20_000) fail('ads.txt maksimal 20.000 karakter');
  text.split('\n').forEach((raw, i) => {
    const line = raw.trim();
    if (!line || line.startsWith('#')) return;
    if (!RECORD.test(line) && !VARIABLE.test(line)) fail(`ads.txt baris ${i + 1} tidak sesuai format: ${line.slice(0, 80)}`);
  });
  return `${text}\n`;
}

// A user with a domain scope (users.tenant_id) manages ads only for that domain; admins and unscoped
// ad staff manage every domain. Checked by every ad endpoint and by the admin page.
export const canManageAds = (user: Pick<User, 'role' | 'tenantId'>, tenantId: number) =>
  user.role === 'admin' || user.tenantId === null || user.tenantId === tenantId;

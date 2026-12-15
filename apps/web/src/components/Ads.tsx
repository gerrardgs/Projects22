/* eslint-disable @next/next/no-img-element -- ad creatives come from arbitrary sizes on the media host */
import { AdSlot } from './Chrome';
import { AdsenseUnit } from './AdsenseUnit';
import { ADSENSE_CLIENT, ADSENSE_SLOT } from '@/lib/ads';
import { currentTenant } from '@/lib/current';
import { repo } from '@/lib/repo';
import { mediaUrl } from '@/lib/storage';

// Renders this domain's ad for a placement. Only placements switched on for the domain (ad_slots_config)
// exist; their space is always reserved (anti-CLS), whether or not an ad is booked. Banners and AdSense
// units belong to one domain, so pusat and every cabang show different ads. Clicks go through /main/banner_ref/{id}.
export async function BannerSlot({ code, className = '' }: { code: string; className?: string }) {
  const tenant = await currentTenant();
  const r = repo();
  const [slots, banners] = await Promise.all([r.adSlots(tenant.id), r.activeBanners(tenant.id, new Date().toISOString())]);
  const slot = slots[code];
  if (!slot) return null;
  const b = banners.find((x) => x.slotCode === code);
  if (!b) return <AdSlot w={slot.width} h={slot.height} className={className} />;
  if (b.kind === 'adsense') {
    // Re-checked at render time: the database CHECK and the service already enforce the same patterns.
    if (!ADSENSE_CLIENT.test(b.adsenseClient ?? '') || !ADSENSE_SLOT.test(b.adsenseSlot ?? '')) return <AdSlot w={slot.width} h={slot.height} className={className} />;
    return (
      <div className={`ad-slot relative grid place-items-center overflow-hidden ${className}`}
        style={{ ['--ad-w' as string]: slot.width, ['--ad-h' as string]: slot.height }}>
        <AdsenseUnit client={b.adsenseClient!} slot={b.adsenseSlot!} width={slot.width} height={slot.height} />
      </div>
    );
  }
  const img = mediaUrl(b.imageObjectKey);
  return (
    <a href={`/main/banner_ref/${b.id}`} rel="sponsored noopener" target="_blank"
      className={`ad-slot relative grid place-items-center overflow-hidden border border-rule bg-paper-2 ${className}`}
      style={{ ['--ad-w' as string]: slot.width, ['--ad-h' as string]: slot.height }}>
      {img ? (
        <img src={img} alt={`Iklan: ${b.title}`} width={slot.width} height={slot.height} className="h-full w-full object-cover" loading="lazy" />
      ) : (
        <span className="px-4 text-center">
          <span className="block text-[10px] uppercase tracking-widest text-muted">Iklan</span>
          <span className="headline mt-1 block text-lg font-bold">{b.title}</span>
        </span>
      )}
    </a>
  );
}

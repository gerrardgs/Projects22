/* eslint-disable @next/next/no-img-element -- ad creatives come from arbitrary sizes on the media host */
import { AdSlot } from './Chrome';
import { currentTenant } from '@/lib/current';
import { repo } from '@/lib/repo';
import { mediaUrl } from '@/lib/storage';

// Renders the tenant's banner for a slot. Space is always reserved from ad_slots_config
// (anti-CLS), whether or not a banner is booked. Clicks go through /main/banner_ref/{id}.
export async function BannerSlot({ code, className = '' }: { code: string; className?: string }) {
  const tenant = await currentTenant();
  const r = repo();
  const [slots, banners] = await Promise.all([r.adSlots(tenant.id), r.activeBanners(tenant.id, new Date().toISOString())]);
  const slot = slots[code];
  if (!slot) return null;
  const b = banners.find((x) => x.slotCode === code);
  if (!b) return <AdSlot w={slot.width} h={slot.height} className={className} />;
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

import { AdsManager } from '@/components/admin/AdsManager';
import { requireAuth } from '@/lib/admin/guard';
import { repo } from '@/lib/repo';
import { mediaBaseUrl } from '@/lib/storage';

export const metadata = { title: 'Iklan' };

export default async function AdsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireAuth(['admin', 'iklan']);
  const store = repo();
  const tenants = await store.tenants();
  const wanted = (await searchParams).tenant;
  const tenant = tenants.find((t) => t.code === wanted) ?? tenants[0];
  const [slots, banners] = await Promise.all([store.adSlots(tenant.id), store.banners(tenant.id)]);
  return <AdsManager key={tenant.code} code={tenant.code} initialSlots={slots} banners={banners} mediaBase={mediaBaseUrl()} />;
}

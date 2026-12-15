import { AdsManager } from '@/components/admin/AdsManager';
import { requireAuth } from '@/lib/admin/guard';
import { canManageAds } from '@/lib/ads';
import { repo } from '@/lib/repo';
import { mediaBaseUrl } from '@/lib/storage';

export const metadata = { title: 'Iklan' };

export default async function AdsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const { user } = await requireAuth(['admin', 'iklan']);
  const store = repo();
  // Ad staff of one cabang only see and edit their own domain; the API enforces the same rule.
  const tenants = (await store.tenants()).filter((t) => canManageAds(user, t.id));
  const wanted = (await searchParams).tenant;
  const tenant = tenants.find((t) => t.code === wanted) ?? tenants[0];
  if (!tenant) return <p className="text-sm text-muted">Akun ini belum ditugaskan ke domain yang aktif. Hubungi admin.</p>;
  const [slots, banners, adsTxt] = await Promise.all([store.adSlots(tenant.id), store.banners(tenant.id), store.adsTxt(tenant.id)]);
  return (
    <AdsManager key={tenant.code} code={tenant.code} domains={tenants.map((t) => ({ code: t.code, displayName: t.displayName }))}
      initialSlots={slots} banners={banners} adsTxt={adsTxt} mediaBase={mediaBaseUrl()} />
  );
}

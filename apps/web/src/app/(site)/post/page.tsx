import type { Metadata } from 'next';
import { Listing, pageParam } from '@/components/Listing';
import { currentTenant } from '@/lib/current';
import { repo } from '@/lib/repo';
import { requestNow } from '@/lib/format';

const PER_PAGE = 13;
export const metadata: Metadata = { title: 'Berita Terbaru', alternates: { canonical: '/post' } };

export default async function LatestPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const tenant = await currentTenant();
  const page = pageParam((await searchParams).page);
  const r = repo();
  const [items, total, mostRead] = await Promise.all([
    r.latest(tenant.id, { limit: PER_PAGE, offset: (page - 1) * PER_PAGE }),
    r.countLatest(tenant.id),
    r.mostRead(tenant.id, 5),
  ]);
  return (
    <Listing title="Terbaru" intro="Semua berita, diurutkan dari yang paling baru." items={items} mostRead={mostRead}
      page={page} pages={Math.max(1, Math.ceil(total / PER_PAGE))} basePath="/post" now={requestNow()} />
  );
}

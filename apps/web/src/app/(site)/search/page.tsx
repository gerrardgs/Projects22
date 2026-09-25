import type { Metadata } from 'next';
import { Listing } from '@/components/Listing';
import { currentTenant } from '@/lib/current';
import { repo } from '@/lib/repo';
import { requestNow } from '@/lib/format';

export const metadata: Metadata = { title: 'Pencarian', robots: { index: false } };

export default async function SearchPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const raw = (await searchParams).q;
  const q = (Array.isArray(raw) ? raw[0] : raw ?? '').trim().slice(0, 100);
  const tenant = await currentTenant();
  const r = repo();
  const [items, mostRead] = await Promise.all([q ? r.search(tenant.id, q, 30) : Promise.resolve([]), r.mostRead(tenant.id, 5)]);
  return (
    <Listing
      title="Pencarian"
      intro={q ? `${items.length} hasil untuk “${q}”` : 'Ketik kata kunci di kolom pencarian.'}
      items={items} mostRead={mostRead} page={1} pages={1} basePath="/search" now={requestNow()}
    />
  );
}

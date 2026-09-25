import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Listing } from '@/components/Listing';
import { currentTenant } from '@/lib/current';
import { requestNow } from '@/lib/format';
import { repo } from '@/lib/repo';

type Props = { params: Promise<{ slug: string }> };

async function load(params: Props['params']) {
  const t = await repo().tag((await params).slug);
  if (!t) notFound();
  return t;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await load(params);
  return { title: `#${t.name}`, alternates: { canonical: `/tag/${t.slug}` } };
}

// New URL space (the legacy site exposes no tag pages), so it cannot collide with BR-01.
export default async function TagPage({ params }: Props) {
  const t = await load(params);
  const tenant = await currentTenant();
  const [items, mostRead] = await Promise.all([
    repo().latest(tenant.id, { tagId: t.id, limit: 30 }),
    repo().mostRead(tenant.id, 5),
  ]);
  return <Listing title={`#${t.name}`} intro={`${items.length} berita dengan tag ini.`} items={items} mostRead={mostRead}
    page={1} pages={1} basePath={`/tag/${t.slug}`} now={requestNow()} />;
}

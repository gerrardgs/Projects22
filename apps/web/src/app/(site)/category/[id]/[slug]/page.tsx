import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Listing, pageParam } from '@/components/Listing';
import { currentTenant } from '@/lib/current';
import { repo } from '@/lib/repo';
import { categoryPath } from '@/lib/url-contract';
import { requestNow } from '@/lib/format';

const PER_PAGE = 13;
type Props = { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

async function loadCategory(params: Props['params']) {
  const { id } = await params;
  const c = /^\d+$/.test(id) ? await repo().category(Number(id)) : null;
  if (!c) notFound();
  return c;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const c = await loadCategory(params);
  return { title: c.name, alternates: { canonical: categoryPath(c) } };
}

export default async function CategoryPage({ params, searchParams }: Props) {
  const c = await loadCategory(params);
  const tenant = await currentTenant();
  const page = pageParam((await searchParams).page);
  const r = repo();
  const [items, total, mostRead] = await Promise.all([
    r.latest(tenant.id, { categoryId: c.id, limit: PER_PAGE, offset: (page - 1) * PER_PAGE }),
    r.countLatest(tenant.id, c.id),
    r.mostRead(tenant.id, 5),
  ]);
  return (
    <Listing title={c.name} intro={`Kumpulan berita ${c.name} dari ${tenant.displayName}.`} items={items} mostRead={mostRead}
      page={page} pages={Math.max(1, Math.ceil(total / PER_PAGE))} basePath={categoryPath(c)} now={requestNow()} />
  );
}

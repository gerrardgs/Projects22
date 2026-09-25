import Link from 'next/link';
import { Card, Notice, StatusBadge } from '@/components/admin/ui';
import { requireAuth } from '@/lib/admin/guard';
import { formatDateTime } from '@/lib/format';
import { repo } from '@/lib/repo';
import type { ArticleStatus } from '@/lib/types';

export default async function Dashboard({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const { user } = await requireAuth();
  const store = repo();
  const own = user.role === 'wartawan' ? user.id : undefined;
  const statuses: ArticleStatus[] = ['draft', 'review', 'published', 'unpublished'];
  const counts = await Promise.all(statuses.map(async (s) => [s, (await store.adminArticles({ limit: 1000, status: s, authorId: own })).length] as const));
  const recent = await store.adminArticles({ limit: 8, authorId: own });
  const review = user.role !== 'wartawan' && user.role !== 'iklan' ? await store.adminArticles({ limit: 5, status: 'review' }) : [];
  return (
    <div className="space-y-6">
      {(await searchParams).denied && <Notice kind="error">Halaman itu tidak tersedia untuk peran Anda.</Notice>}
      <div>
        <h1 className="text-2xl font-black tracking-tight">Halo, {user.displayName}</h1>
        <p className="text-sm text-muted">Satu dashboard untuk seluruh domain jaringan Lentera.</p>
      </div>
      {user.role !== 'iklan' && (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {counts.map(([s, n]) => (
            <Link key={s} href={`/admin/articles?status=${s}`} className="rounded-xl border border-rule bg-white p-4 shadow-sm hover:border-ink">
              <StatusBadge status={s} />
              <div className="mt-2 text-3xl font-black">{n}</div>
            </Link>
          ))}
        </div>
      )}
      {review.length > 0 && (
        <Card title="Menunggu review redaktur">
          <ul className="divide-y divide-rule">
            {review.map((a) => (
              <li key={a.id} className="flex items-center justify-between py-2 text-sm">
                <Link href={`/admin/articles/${a.id}`} className="font-semibold hover:underline">{a.title}</Link>
                <span className="text-xs text-muted">{formatDateTime(a.updatedAt)}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}
      {user.role !== 'iklan' && (
        <Card title="Terakhir diubah" action={<Link href="/admin/articles/new" className="text-sm font-semibold text-ember">+ Tulis baru</Link>}>
          <ul className="divide-y divide-rule">
            {recent.map((a) => (
              <li key={a.id} className="flex items-center justify-between gap-4 py-2 text-sm">
                <Link href={`/admin/articles/${a.id}`} className="min-w-0 truncate font-medium hover:underline">{a.title}</Link>
                <StatusBadge status={a.status} />
              </li>
            ))}
          </ul>
        </Card>
      )}
      {user.role === 'iklan' && (
        <Card title="Iklan"><Link href="/admin/iklan" className="font-semibold text-ember">Kelola slot dan banner semua domain →</Link></Card>
      )}
    </div>
  );
}
